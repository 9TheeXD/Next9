const crypto = require('crypto');
const https = require('https');
const zlib = require('zlib');
const { getDb } = require('./db');

// Read directly from process.env since Next.js loads .env automatically.
const getR2Config = () => ({
    accountId: (process.env.CF_ACCOUNT_ID || '').trim(),
    accessKey: (process.env.R2_ACCESS_KEY || '').trim(),
    secretKey: (process.env.R2_SECRET_KEY || '').trim(),
    bucket: (process.env.R2_BUCKET || 'assets').trim(),
});

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const BACKUP_PREFIX = 'next9/assess-row/assess-db-backup_';
const BACKUP_KEY_RE = /^next9\/assess-row\/assess-db-backup_(\d{4}-\d{2}-\d{2})_(\d{2}-\d{2}-\d{2})\.json\.gz$/;
const THAI_OFFSET_MS = 7 * 60 * 60 * 1000;
const DUMP_PAGE_SIZE = 2000;

function rfc3986(str) {
    return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function sign(k, m) {
    return crypto.createHmac('sha256', k).update(m).digest();
}

function buildCanonicalQuery(params) {
    return Object.keys(params)
        .map((k) => [rfc3986(k), rfc3986(params[k])])
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
        .map(([k, v]) => `${k}=${v}`)
        .join('&');
}

function r2Request({ method, canonicalUri, queryParams = {}, body = null, contentType = null }) {
    return new Promise((resolve, reject) => {
        const { accountId, accessKey, secretKey } = getR2Config();
        if (!accountId || !accessKey || !secretKey) {
            return reject(new Error('Missing R2 credentials in environment variables'));
        }
        const host = `${accountId}.r2.cloudflarestorage.com`;
        const now = new Date();
        const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
        const dateStamp = amzDate.slice(0, 8);
        const payloadHash = body ? crypto.createHash('sha256').update(body).digest('hex') : EMPTY_SHA256;
        const canonicalQuery = buildCanonicalQuery(queryParams);
        const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
        const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
        const canonicalRequest = [method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
        const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
        const stringToSign = [
            'AWS4-HMAC-SHA256',
            amzDate,
            credentialScope,
            crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
        ].join('\n');
        const kSigning = sign(sign(sign(sign(Buffer.from('AWS4' + secretKey), dateStamp), 'auto'), 's3'), 'aws4_request');
        const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
        const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

        const headers = {
            'x-amz-content-sha256': payloadHash,
            'x-amz-date': amzDate,
            Authorization: authorization,
        };
        if (contentType) headers['Content-Type'] = contentType;
        if (body) headers['Content-Length'] = body.length;

        const path = canonicalQuery ? `${canonicalUri}?${canonicalQuery}` : canonicalUri;
        const req = https.request({ host, path, method, headers }, (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({ statusCode: res.statusCode, data });
                } else {
                    reject(new Error(`R2 ${method} failed: ${res.statusCode} ${data.slice(0, 300)}`));
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
}

function uploadBufferToR2(key, buffer, contentType) {
    const { bucket } = getR2Config();
    const canonicalUri = `/${rfc3986(bucket)}/${key.split('/').map(rfc3986).join('/')}`;
    return r2Request({ method: 'PUT', canonicalUri, body: buffer, contentType });
}

function deleteFromR2(key) {
    const { bucket } = getR2Config();
    const canonicalUri = `/${rfc3986(bucket)}/${key.split('/').map(rfc3986).join('/')}`;
    return r2Request({ method: 'DELETE', canonicalUri });
}

function decodeXml(s) {
    return s
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&');
}

async function listR2Keys(prefix) {
    const { bucket } = getR2Config();
    const canonicalUri = `/${rfc3986(bucket)}`;
    const keys = [];
    let cursor = null;
    for (let page = 0; page < 20; page++) {
        const queryParams = { 'list-type': '2', prefix, 'max-keys': '1000' };
        if (cursor) queryParams['continuation-token'] = cursor;
        const { data } = await r2Request({ method: 'GET', canonicalUri, queryParams });
        const contentRe = /<Contents>([\s\S]*?)<\/Contents>/g;
        let m;
        while ((m = contentRe.exec(data)) !== null) {
            const km = /<Key>([\s\S]*?)<\/Key>/.exec(m[1]);
            if (km) keys.push(decodeXml(km[1]));
        }
        const trunc = /<IsTruncated>true<\/IsTruncated>/.test(data);
        const nextM = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(data);
        if (!trunc || !nextM) break;
        cursor = decodeXml(nextM[1]);
    }
    return keys;
}

// GFS retention policy (Asia/Bangkok calendar):
// - Daily:   latest backup per day for the last 30 days (days 1-30)
// - Monthly: latest backup per calendar month for months 2-6 (offsets 1..5 months before today's month)
// - Yearly:  latest backup per calendar year for every year
// Total kept: <= 35 + number of past years. Everything else matching BACKUP_KEY_RE is deleted.
function selectBackupsToDelete(keys, { now = new Date(), alwaysKeep = null, keyRe = BACKUP_KEY_RE } = {}) {
    const parsed = [];
    for (const key of keys) {
        const m = keyRe.exec(key);
        if (!m) continue;
        const dateStr = m[1]; // YYYY-MM-DD
        const timeStr = m[2]; // HH-MM-SS
        parsed.push({
            key,
            dateStr,
            monthStr: dateStr.slice(0, 7),
            yearStr: dateStr.slice(0, 4),
            sortKey: `${dateStr}_${timeStr}`,
        });
    }
    if (parsed.length === 0) return { keep: [], remove: [] };

    // Sort newest first so the first entry seen for a day/month/year is the latest backup of that period.
    parsed.sort((a, b) => (a.sortKey < b.sortKey ? 1 : a.sortKey > b.sortKey ? -1 : 0));

    const thaiNow = new Date(now.getTime() + THAI_OFFSET_MS);
    const curYear = thaiNow.getUTCFullYear();
    const curMonth = thaiNow.getUTCMonth(); // 0..11
    const curDay = thaiNow.getUTCDate();

    const dailyStart = new Date(Date.UTC(curYear, curMonth, curDay - 29)).toISOString().slice(0, 10);
    const monthlyTargets = new Set();
    for (let offset = 1; offset <= 5; offset++) {
        const d = new Date(Date.UTC(curYear, curMonth - offset, 1));
        monthlyTargets.add(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    }

    const keepSet = new Set();
    if (alwaysKeep) keepSet.add(alwaysKeep);

    const seenDay = new Set();
    const seenMonth = new Set();
    const seenYear = new Set();

    for (const item of parsed) {
        if (item.dateStr >= dailyStart && !seenDay.has(item.dateStr)) {
            seenDay.add(item.dateStr);
            keepSet.add(item.key);
        }
        if (monthlyTargets.has(item.monthStr) && !seenMonth.has(item.monthStr)) {
            seenMonth.add(item.monthStr);
            keepSet.add(item.key);
        }
        if (!seenYear.has(item.yearStr)) {
            seenYear.add(item.yearStr);
            keepSet.add(item.key);
        }
    }

    // Safety guard: never delete everything.
    if (keepSet.size === 0) return { keep: parsed.map((p) => p.key), remove: [] };

    const keep = [];
    const remove = [];
    for (const item of parsed) {
        if (keepSet.has(item.key)) keep.push(item.key);
        else remove.push(item.key);
    }
    return { keep, remove };
}

async function dumpTablePaginated(db, table) {
    const all = [];
    for (let offset = 0; ; offset += DUMP_PAGE_SIZE) {
        const batch = await db.prepare(`SELECT * FROM "${table}" LIMIT ? OFFSET ?`).all(DUMP_PAGE_SIZE, offset);
        for (let i = 0; i < batch.length; i++) all.push(batch[i]);
        if (batch.length < DUMP_PAGE_SIZE) break;
    }
    return all;
}

// Daily copy of every table to R2 as gzipped JSON (Vercel cron: GET /api/cron/backup)
// followed by GFS retention pruning (30 daily + months 2-6 monthly + yearly).
async function runBackup() {
    const db = getDb();
    const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()).map((r) => r.name);
    const now = new Date();
    const dump = { createdAt: now.toISOString(), tables: {} };
    for (const t of tables) dump.tables[t] = await dumpTablePaginated(db, t);
    const compressedBuffer = zlib.gzipSync(Buffer.from(JSON.stringify(dump)));

    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const getP = (type) => parts.find((p) => p.type === type).value;
    const dateStr = `${getP('year')}-${getP('month')}-${getP('day')}_${getP('hour')}-${getP('minute')}-${getP('second')}`;
    const r2Key = `${BACKUP_PREFIX}${dateStr}.json.gz`;

    await uploadBufferToR2(r2Key, compressedBuffer, 'application/gzip');

    let kept = 0;
    let deleted = 0;
    try {
        const existingKeys = await listR2Keys(BACKUP_PREFIX);
        if (!existingKeys.includes(r2Key)) existingKeys.push(r2Key);
        const plan = selectBackupsToDelete(existingKeys, { now, alwaysKeep: r2Key });
        kept = plan.keep.length;
        for (const oldKey of plan.remove) {
            await deleteFromR2(oldKey);
            deleted++;
        }
    } catch (e) {
        console.error('[Backup] retention prune failed:', e.message);
    }

    console.log(`[Backup] ${r2Key} (${compressedBuffer.length} bytes, ${tables.length} tables, kept=${kept}, deleted=${deleted})`);
    return { key: r2Key, bytes: compressedBuffer.length, tables: tables.length, kept, deleted };
}

module.exports = { runBackup, selectBackupsToDelete };
