// TEMPORARY FILE — Read-only Cloudflare R2 API adapter matching the original /api/photos/* & /api/image/*
// contracts so the copied original Photos UI can run directly from R2 while waiting to merge Turso DB.
// Does NOT modify or touch any existing route, middleware, or database.
//
// To remove completely later:
//   rm -rf next/web/src/app/temp-r2-photos next/web/src/components/temp-r2-photos next/web/src/lib/temp-r2-photos next/web/src/pages/api/temp-r2-photos

import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "node:crypto";

export const config = {
  maxDuration: 60,
};

const PHOTOS_PREFIX = "next9/photos/";
const COOKIE_NAME = "temp_r2_photos_sess";
const SESSION_TTL_SEC = 12 * 60 * 60;
const PRESIGN_TTL_SEC = 30 * 60;
const ALBUMS_CACHE_MS = 3 * 60 * 1000;
const ALBUM_ITEMS_CACHE_MS = 3 * 60 * 1000;
const MAX_ALBUM_CACHE_ENTRIES = 60;
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

const ALBUM_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const BASE_ID_RE = /^[a-zA-Z0-9._-]{1,200}$/;
const FILE_NAME_RE = /^[a-zA-Z0-9._-]{1,255}$/;
const VARIANT_RE = /^(.+)_(thumb|sd|medium|4k|original|preview)(\.[^.]+)$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|m4v|avi)$/i;
const IMAGE_EXT_RE = /\.(webp|jpe?g|png|gif|avif|heic|heif)$/i;
const ALLOWED_VARIANTS = new Set(["thumb", "sd", "medium", "4k", "original", "preview"]);
const THAI_OFFSET_MS = 7 * 60 * 60 * 1000;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 20;

interface R2Config {
  accountId: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  host: string;
}

interface R2Object {
  key: string;
  name: string;
  lastModified: string;
  tsMs: number;
  size: number;
}

interface ListResult {
  prefixes: string[];
  objects: R2Object[];
  isTruncated: boolean;
  nextCursor: string | null;
}

interface StoredMedia {
  baseId: string;
  id: string; // `${albumId}~${baseId}`
  albumId: string;
  variants: Record<string, string>; // variant -> filename
  originalName: string;
  isVideo: boolean;
  sizeBytes: number;
  tsMs: number;
  dayKey: string;
}

interface AlbumEntry {
  id: string;
  name: string;
  parent_id: null;
  child_count: number;
  has_access: boolean;
  is_locked: boolean;
  pinned_at: null;
  cover_image_id: string | null;
  cover_images: { id: string; preview_b64: null }[];
  photo_count: number;
  video_count: number;
  total_folders: number;
  total_photos: number;
  total_videos: number;
  event_date: number;
  created_at: number;
  updated_at: number;
}

interface AlbumItemsCacheEntry {
  at: number;
  items: StoredMedia[];
  byBaseId: Map<string, StoredMedia>;
  photoCount: number;
  videoCount: number;
  latestMs: number;
}

let albumsCache: { at: number; albums: AlbumEntry[]; body: string; etag: string } | null = null;
const albumItemsCache = new Map<string, AlbumItemsCacheEntry>();
const coverVariantsCache = new Map<string, Record<string, string>>();

function getR2Config(): R2Config | null {
  const accountId = (process.env.CF_ACCOUNT_ID || "").trim();
  const accessKey = (process.env.R2_ACCESS_KEY || "").trim();
  const secretKey = (process.env.R2_SECRET_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "assets").trim();
  if (!accountId || !accessKey || !secretKey || !bucket) return null;
  return { accountId, accessKey, secretKey, bucket, host: `${accountId}.r2.cloudflarestorage.com` };
}

function getSigningKey(): Buffer | null {
  const albumSecret = (process.env.ALBUM_TOKEN_SECRET || "").trim();
  if (albumSecret.length >= 16) {
    return crypto.createHash("sha256").update(`temp-r2-photos:v2:${albumSecret}`).digest();
  }
  const r2Secret = (process.env.R2_SECRET_KEY || "").trim();
  if (r2Secret.length >= 16) {
    return crypto.createHash("sha256").update(`temp-r2-photos:v2:${r2Secret}`).digest();
  }
  return null;
}

function getAllowedPasswords(): string[] {
  return [process.env.PHOTOS_PASSWORD, process.env.ADMIN_PASSWORD]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0);
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function createSessionToken(signingKey: Buffer): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = b64url(crypto.randomBytes(12));
  const payload = b64url(JSON.stringify({ exp, nonce }));
  const sig = b64url(crypto.createHmac("sha256", signingKey).update(payload).digest());
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined, signingKey: Buffer): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = b64url(crypto.createHmac("sha256", signingKey).update(payload).digest());
  const sb = Buffer.from(sig);
  const eb = Buffer.from(expected);
  if (sb.length !== eb.length || !crypto.timingSafeEqual(sb, eb)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as {
      exp?: unknown;
    };
    return typeof parsed.exp === "number" && parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  const parts = header.split(";");
  for (let i = 0; i < parts.length; i += 1) {
    const eq = parts[i].indexOf("=");
    if (eq <= 0) continue;
    const k = parts[i].slice(0, eq).trim();
    const v = parts[i].slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function isSecureRequest(req: NextApiRequest): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return proto === "https" || process.env.NODE_ENV === "production";
}

function setSessionCookie(req: NextApiRequest, res: NextApiResponse, value: string, maxAge: number): void {
  const attrs = [
    `${COOKIE_NAME}=${value}`,
    "HttpOnly",
    "Path=/api/temp-r2-photos",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isSecureRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function setSecurityHeaders(res: NextApiResponse, cacheControl = "no-store"): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Cache-Control", cacheControl);
}

function checkSameOrigin(req: NextApiRequest): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === (Array.isArray(host) ? host[0] : host);
  } catch {
    return false;
  }
}

function clientIp(req: NextApiRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= LOGIN_MAX_ATTEMPTS;
}

function isAuthed(req: NextApiRequest, signingKey: Buffer): boolean {
  const cookies = parseCookies(req.headers.cookie);
  if (verifySessionToken(cookies[COOKIE_NAME], signingKey)) return true;
  const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization.trim() : "";
  if (authHeader.length > 0) {
    const allowed = getAllowedPasswords();
    if (allowed.some((p) => safeEqual(authHeader, p))) return true;
  }
  return false;
}

function rfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function deriveSigningKey(secretKey: string, dateStamp: string): Buffer {
  return hmac(hmac(hmac(hmac(Buffer.from("AWS4" + secretKey), dateStamp), "auto"), "s3"), "aws4_request");
}

function amzTimestamps(date: Date): { amzDate: string; dateStamp: string } {
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

function buildCanonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .map((k) => [rfc3986(k), rfc3986(params[k])] as const)
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

function extractTag(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`);
  const m = re.exec(xml);
  return m ? decodeXml(m[1]) : null;
}

function parseListObjectsXml(xml: string): ListResult {
  const prefixes: string[] = [];
  const prefixRe = /<CommonPrefixes>([\s\S]*?)<\/CommonPrefixes>/g;
  let pm: RegExpExecArray | null;
  while ((pm = prefixRe.exec(xml)) !== null) {
    const p = extractTag(pm[1], "Prefix");
    if (p) prefixes.push(p);
  }
  const objects: R2Object[] = [];
  const contentRe = /<Contents>([\s\S]*?)<\/Contents>/g;
  let cm: RegExpExecArray | null;
  while ((cm = contentRe.exec(xml)) !== null) {
    const key = extractTag(cm[1], "Key");
    if (!key) continue;
    const lastModified = extractTag(cm[1], "LastModified") || "";
    const parsedTs = lastModified ? Date.parse(lastModified) : 0;
    const tsMs = Number.isFinite(parsedTs) ? parsedTs : 0;
    const size = Number(extractTag(cm[1], "Size") || "0") || 0;
    const slash = key.lastIndexOf("/");
    objects.push({ key, name: slash >= 0 ? key.slice(slash + 1) : key, lastModified, tsMs, size });
  }
  const isTruncated = extractTag(xml, "IsTruncated") === "true";
  const nextCursor = isTruncated ? extractTag(xml, "NextContinuationToken") : null;
  return { prefixes, objects, isTruncated, nextCursor };
}

async function listR2(
  cfg: R2Config,
  opts: { prefix: string; delimiter?: string; maxKeys?: number; cursor?: string }
): Promise<ListResult> {
  const { amzDate, dateStamp } = amzTimestamps(new Date());
  const params: Record<string, string> = {
    "list-type": "2",
    prefix: opts.prefix,
    "max-keys": String(opts.maxKeys || 1000),
  };
  if (opts.delimiter) params.delimiter = opts.delimiter;
  if (opts.cursor) params["continuation-token"] = opts.cursor;
  const canonicalUri = `/${rfc3986(cfg.bucket)}`;
  const canonicalQuery = buildCanonicalQuery(params);
  const canonicalHeaders = `host:${cfg.host}\nx-amz-content-sha256:${EMPTY_SHA256}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["GET", canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, EMPTY_SHA256].join("\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    crypto.createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const signature = crypto.createHmac("sha256", deriveSigningKey(cfg.secretKey, dateStamp)).update(stringToSign).digest("hex");
  const resp = await fetch(`https://${cfg.host}${canonicalUri}?${canonicalQuery}`, {
    method: "GET",
    headers: {
      Host: cfg.host,
      "x-amz-content-sha256": EMPTY_SHA256,
      "x-amz-date": amzDate,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  });
  if (!resp.ok) throw new Error(`R2 list failed: ${resp.status}`);
  return parseListObjectsXml(await resp.text());
}

function presignR2Get(cfg: R2Config, key: string, downloadName?: string): string {
  const { amzDate, dateStamp } = amzTimestamps(new Date());
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${rfc3986(cfg.bucket)}/${key.split("/").map(rfc3986).join("/")}`;
  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKey}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(PRESIGN_TTL_SEC),
    "X-Amz-SignedHeaders": "host",
  };
  if (downloadName) {
    const safeName = downloadName.replace(/[^a-zA-Z0-9._-]/g, "_");
    params["response-content-disposition"] = `attachment; filename="${safeName}"`;
  }
  const canonicalQuery = buildCanonicalQuery(params);
  const canonicalRequest = ["GET", canonicalUri, canonicalQuery, `host:${cfg.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    crypto.createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const signature = crypto.createHmac("sha256", deriveSigningKey(cfg.secretKey, dateStamp)).update(stringToSign).digest("hex");
  return `https://${cfg.host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function dayKeyThai(tsMs: number): string {
  if (!tsMs) return "1970-01-01";
  return new Date(tsMs + THAI_OFFSET_MS).toISOString().slice(0, 10);
}

function isValidAlbumId(v: string): boolean {
  return ALBUM_ID_RE.test(v);
}

function isValidBaseId(v: string): boolean {
  return BASE_ID_RE.test(v) && !v.includes("..") && !v.startsWith(".");
}

function isValidFileName(v: string): boolean {
  return FILE_NAME_RE.test(v) && !v.includes("..") && !v.startsWith(".");
}

function pickVariantFile(variants: Record<string, string>, wanted: string): string | null {
  const order: Record<string, string[]> = {
    preview: ["preview", "thumb", "sd", "medium", "original"],
    thumb: ["thumb", "sd", "medium", "original", "preview"],
    sd: ["sd", "medium", "thumb", "4k", "original"],
    medium: ["medium", "sd", "4k", "original", "thumb"],
    "4k": ["4k", "original", "medium", "sd"],
    original: ["original", "4k", "medium", "sd", "thumb"],
  };
  const chain = order[wanted] || order.original;
  for (let i = 0; i < chain.length; i += 1) {
    const f = variants[chain[i]];
    if (f && isValidFileName(f)) return f;
  }
  return null;
}

function groupObjects(objects: R2Object[], albumId: string): StoredMedia[] {
  const prefix = `${PHOTOS_PREFIX}${albumId}/`;
  const map = new Map<string, { variants: Record<string, string>; sizes: Record<string, number>; latest: number }>();

  for (let i = 0; i < objects.length; i += 1) {
    const o = objects[i];
    if (!o.key.startsWith(prefix)) continue;
    const rel = o.key.slice(prefix.length);
    if (!rel || rel.includes("/") || !isValidFileName(rel)) continue;
    const m = VARIANT_RE.exec(rel);
    const baseId = m ? m[1] : rel;
    if (!isValidBaseId(baseId)) continue;
    const kind = m ? m[2].toLowerCase() : "original";

    let g = map.get(baseId);
    if (!g) {
      g = { variants: {}, sizes: {}, latest: o.tsMs };
      map.set(baseId, g);
    }
    if (!g.variants[kind] || o.size > (g.sizes[kind] || 0)) {
      g.variants[kind] = rel;
      g.sizes[kind] = o.size;
    }
    if (o.tsMs > g.latest) g.latest = o.tsMs;
  }

  const out: StoredMedia[] = [];
  const entries = Array.from(map.entries());
  for (let i = 0; i < entries.length; i += 1) {
    const [baseId, g] = entries[i];
    const orig = pickVariantFile(g.variants, "original");
    if (!orig) continue;
    const isVideo = VIDEO_EXT_RE.test(orig);
    out.push({
      baseId,
      id: `${albumId}~${baseId}`,
      albumId,
      variants: g.variants,
      originalName: orig,
      isVideo,
      sizeBytes: g.sizes.original || g.sizes["4k"] || g.sizes.medium || g.sizes.sd || g.sizes.thumb || 0,
      tsMs: g.latest,
      dayKey: dayKeyThai(g.latest),
    });
  }
  out.sort((a, b) => b.tsMs - a.tsMs || (a.baseId < b.baseId ? 1 : -1));
  return out;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let idx = 0;
  async function worker(): Promise<void> {
    while (idx < items.length) {
      const i = idx;
      idx += 1;
      results[i] = await fn(items[i]);
    }
  }
  const workers: Promise<void>[] = [];
  for (let i = 0; i < Math.min(limit, items.length); i += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

function formatThaiAlbumLabel(id: string, tsMs: number): string {
  if (!tsMs) return id;
  const d = new Date(tsMs + THAI_OFFSET_MS);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(d.getUTCFullYear() + 543).slice(-2);
  return `${dd}/${mm}/${yy} · ${id}`;
}

async function getAllAlbums(cfg: R2Config): Promise<{ albums: AlbumEntry[]; body: string; etag: string }> {
  if (albumsCache && Date.now() - albumsCache.at < ALBUMS_CACHE_MS) return albumsCache;

  const albumIds: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page += 1) {
    const res = await listR2(cfg, { prefix: PHOTOS_PREFIX, delimiter: "/", maxKeys: 1000, cursor });
    for (let i = 0; i < res.prefixes.length; i += 1) {
      const p = res.prefixes[i];
      if (!p.startsWith(PHOTOS_PREFIX) || !p.endsWith("/")) continue;
      const id = p.slice(PHOTOS_PREFIX.length, -1);
      if (isValidAlbumId(id)) albumIds.push(id);
    }
    if (!res.isTruncated || !res.nextCursor) break;
    cursor = res.nextCursor;
  }

  const albums = await mapWithConcurrency<string, AlbumEntry>(albumIds, 16, async (id) => {
    const cached = albumItemsCache.get(id);
    if (cached) {
      const covers = cached.items
        .filter((m) => !m.isVideo || Boolean(m.variants.thumb || m.variants.sd))
        .slice(0, 3)
        .map((m) => ({ id: m.id, preview_b64: null }));
      const ts = cached.latestMs;
      return {
        id,
        name: formatThaiAlbumLabel(id, ts),
        parent_id: null,
        child_count: 0,
        has_access: true,
        is_locked: false,
        pinned_at: null,
        cover_image_id: covers[0] ? covers[0].id : null,
        cover_images: covers,
        photo_count: cached.photoCount,
        video_count: cached.videoCount,
        total_folders: 0,
        total_photos: cached.photoCount,
        total_videos: cached.videoCount,
        event_date: ts,
        created_at: ts,
        updated_at: ts,
      };
    }

    try {
      const sample = await listR2(cfg, { prefix: `${PHOTOS_PREFIX}${id}/`, maxKeys: 24 });
      const grouped = groupObjects(sample.objects, id);
      let latestMs = 0;
      let photoCount = 0;
      let videoCount = 0;
      const covers: { id: string; preview_b64: null }[] = [];
      for (let i = 0; i < grouped.length; i += 1) {
        const m = grouped[i];
        if (m.tsMs > latestMs) latestMs = m.tsMs;
        if (m.isVideo) videoCount += 1;
        else photoCount += 1;
        if (covers.length < 3 && (!m.isVideo || m.variants.thumb || m.variants.sd || IMAGE_EXT_RE.test(m.originalName))) {
          covers.push({ id: m.id, preview_b64: null });
          coverVariantsCache.set(m.id, m.variants);
        }
      }
      for (let i = 0; i < sample.objects.length; i += 1) {
        if (sample.objects[i].tsMs > latestMs) latestMs = sample.objects[i].tsMs;
      }
      return {
        id,
        name: formatThaiAlbumLabel(id, latestMs),
        parent_id: null,
        child_count: 0,
        has_access: true,
        is_locked: false,
        pinned_at: null,
        cover_image_id: covers[0] ? covers[0].id : null,
        cover_images: covers,
        photo_count: photoCount,
        video_count: videoCount,
        total_folders: 0,
        total_photos: photoCount,
        total_videos: videoCount,
        event_date: latestMs,
        created_at: latestMs,
        updated_at: latestMs,
      };
    } catch {
      return {
        id,
        name: id,
        parent_id: null,
        child_count: 0,
        has_access: true,
        is_locked: false,
        pinned_at: null,
        cover_image_id: null,
        cover_images: [],
        photo_count: 0,
        video_count: 0,
        total_folders: 0,
        total_photos: 0,
        total_videos: 0,
        event_date: 0,
        created_at: 0,
        updated_at: 0,
      };
    }
  });

  // Sort strictly by date descending (newest first).
  albums.sort((a, b) => b.updated_at - a.updated_at || (a.id < b.id ? 1 : -1));
  const body = JSON.stringify(albums);
  const etag = '"' + crypto.createHash("sha1").update(body).digest("base64url") + '"';
  albumsCache = { at: Date.now(), albums, body, etag };
  return albumsCache;
}

async function getAlbumItems(cfg: R2Config, albumId: string): Promise<AlbumItemsCacheEntry> {
  const hit = albumItemsCache.get(albumId);
  if (hit && Date.now() - hit.at < ALBUM_ITEMS_CACHE_MS) return hit;

  const allObjects: R2Object[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 15; page += 1) {
    const res = await listR2(cfg, { prefix: `${PHOTOS_PREFIX}${albumId}/`, maxKeys: 1000, cursor });
    for (let i = 0; i < res.objects.length; i += 1) allObjects.push(res.objects[i]);
    if (!res.isTruncated || !res.nextCursor) break;
    cursor = res.nextCursor;
  }

  const items = groupObjects(allObjects, albumId);
  const byBaseId = new Map<string, StoredMedia>();
  let photoCount = 0;
  let videoCount = 0;
  let latestMs = 0;
  for (let i = 0; i < items.length; i += 1) {
    const m = items[i];
    byBaseId.set(m.baseId, m);
    if (m.isVideo) videoCount += 1;
    else photoCount += 1;
    if (m.tsMs > latestMs) latestMs = m.tsMs;
  }

  const entry: AlbumItemsCacheEntry = { at: Date.now(), items, byBaseId, photoCount, videoCount, latestMs };
  albumItemsCache.set(albumId, entry);
  while (albumItemsCache.size > MAX_ALBUM_CACHE_ENTRIES) {
    const oldestKey = albumItemsCache.keys().next().value;
    if (oldestKey) albumItemsCache.delete(oldestKey);
    else break;
  }
  return entry;
}

function serializePhoto(m: StoredMedia) {
  return {
    id: m.id,
    album_id: m.albumId,
    original_name: m.originalName,
    width: null,
    height: null,
    size_bytes: m.sizeBytes,
    preview_b64: null,
    processing_status: "done",
    last_error: null,
    created_at: m.tsMs,
    date_ref: m.tsMs,
    day_key: m.dayKey,
    taken_at: m.tsMs,
    file_type: m.isVideo ? "video" : "image",
  };
}

function firstQuery(v: string | string[] | undefined): string {
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return "";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  setSecurityHeaders(res);

  const r2 = getR2Config();
  const signingKey = getSigningKey();
  if (!r2 || !signingKey) {
    res.status(503).json({ success: false, message: "Storage proxy is not configured" });
    return;
  }

  const rawPath = req.query.path;
  const parts = Array.isArray(rawPath) ? rawPath : typeof rawPath === "string" ? [rawPath] : [];
  const subPath = "/" + parts.join("/");

  // POST /api/temp-r2-photos/photos/verify
  if (req.method === "POST" && subPath === "/photos/verify") {
    if (!checkSameOrigin(req)) {
      res.status(403).json({ success: false, message: "Forbidden" });
      return;
    }
    const allowed = getAllowedPasswords();
    if (allowed.length === 0) {
      res.status(503).json({ success: false, message: "Password login is not configured" });
      return;
    }
    if (!checkLoginRateLimit(clientIp(req))) {
      res.status(429).json({ success: false, message: "ลองใหม่อีกครั้งภายหลัง" });
      return;
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as { password?: unknown };
    const password = typeof body.password === "string" ? body.password : "";
    if (!password || !allowed.some((p) => safeEqual(password, p))) {
      res.status(401).json({ success: false, message: "รหัสผ่านไม่ถูกต้อง" });
      return;
    }
    setSessionCookie(req, res, createSessionToken(signingKey), SESSION_TTL_SEC);
    res.status(200).json({ success: true });
    return;
  }

  // POST /api/temp-r2-photos/photos/media-summary (read-only estimate for download dialog)
  if (req.method === "POST" && subPath === "/photos/media-summary") {
    if (!isAuthed(req, signingKey)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as { ids?: unknown };
    const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
    res.status(200).json({
      success: true,
      count: ids.length,
      photos: ids.length,
      videos: 0,
      originalBytes: 0,
      mediumBytes: 0,
      sdBytes: 0,
    });
    return;
  }

  // Reject all mutating endpoints in temporary read-only mode.
  if (req.method !== "GET") {
    res.status(403).json({
      success: false,
      message: "โหมดชั่วคราว (R2) อ่าน/ดาวน์โหลดได้อย่างเดียว — รอ merge ฐานข้อมูลเดิมก่อน",
    });
    return;
  }

  if (!isAuthed(req, signingKey)) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }

  try {
    // GET /api/temp-r2-photos/photos/albums
    if (subPath === "/photos/albums") {
      const data = await getAllAlbums(r2);
      const etag = data.etag;
      if (req.headers["if-none-match"] === etag) {
        res.setHeader("ETag", etag);
        res.setHeader("Cache-Control", "private, no-cache");
        res.status(304).end();
        return;
      }
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "private, no-cache");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.status(200).send(data.body);
      return;
    }

    // GET /api/temp-r2-photos/photos/albums/:id/images
    if (parts[0] === "photos" && parts[1] === "albums" && parts.length === 4 && parts[3] === "images") {
      const albumId = parts[2];
      if (!isValidAlbumId(albumId)) {
        res.status(400).json({ success: false, message: "Invalid album ID" });
        return;
      }
      const entry = await getAlbumItems(r2, albumId);
      const page = Math.max(1, parseInt(firstQuery(req.query.page) || "1", 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(firstQuery(req.query.limit) || "50", 10) || 50));
      const sort = firstQuery(req.query.sort) || "latest";
      const dateFrom = parseInt(firstQuery(req.query.dateFrom) || "0", 10) || 0;
      const dateTo = parseInt(firstQuery(req.query.dateTo) || "0", 10) || 0;

      let filtered = entry.items;
      if (dateFrom > 0 || dateTo > 0) {
        filtered = filtered.filter((m) => (!dateFrom || m.tsMs >= dateFrom) && (!dateTo || m.tsMs <= dateTo));
      }
      if (sort === "oldest") {
        filtered = filtered.slice().sort((a, b) => a.tsMs - b.tsMs);
      }

      const offset = (page - 1) * limit;
      const slice = filtered.slice(offset, offset + limit).map(serializePhoto);
      const album = {
        id: albumId,
        name: formatThaiAlbumLabel(albumId, entry.latestMs),
        is_locked: false,
        event_date: entry.latestMs,
        created_at: entry.latestMs,
        updated_at: entry.latestMs,
        photo_count: entry.photoCount,
        video_count: entry.videoCount,
      };
      const payload: Record<string, unknown> = {
        album,
        images: slice,
        total: filtered.length,
        page,
        limit,
        hasMore: offset + slice.length < filtered.length,
      };
      if (page === 1) {
        payload.breadcrumb = [];
        payload.children = [];
      }
      res.status(200).json(payload);
      return;
    }

    // GET /api/temp-r2-photos/photos/albums/:id/all-images
    if (parts[0] === "photos" && parts[1] === "albums" && parts.length === 4 && parts[3] === "all-images") {
      const albumId = parts[2];
      if (!isValidAlbumId(albumId)) {
        res.status(400).json({ success: false, message: "Invalid album ID" });
        return;
      }
      const entry = await getAlbumItems(r2, albumId);
      const sort = firstQuery(req.query.sort) || "latest";
      const list = sort === "oldest" ? entry.items.slice().reverse() : entry.items;
      res.status(200).json({ success: true, images: list.map(serializePhoto) });
      return;
    }

    // GET /api/temp-r2-photos/photos/albums/:id/status
    if (parts[0] === "photos" && parts[1] === "albums" && parts.length === 4 && parts[3] === "status") {
      const albumId = parts[2];
      const hit = isValidAlbumId(albumId) ? albumItemsCache.get(albumId) : undefined;
      res.status(200).json({ processing: 0, failed: 0, total: hit ? hit.items.length : 0, activeUploads: 0, recent: [] });
      return;
    }

    // GET /api/temp-r2-photos/photos/albums/:id
    if (parts[0] === "photos" && parts[1] === "albums" && parts.length === 3) {
      const albumId = parts[2];
      if (!isValidAlbumId(albumId)) {
        res.status(400).json({ success: false, message: "Invalid album ID" });
        return;
      }
      const entry = await getAlbumItems(r2, albumId);
      res.status(200).json({
        album: {
          id: albumId,
          name: formatThaiAlbumLabel(albumId, entry.latestMs),
          is_locked: false,
          event_date: entry.latestMs,
          created_at: entry.latestMs,
          updated_at: entry.latestMs,
          photo_count: entry.photoCount,
          video_count: entry.videoCount,
        },
      });
      return;
    }

    // GET /api/temp-r2-photos/photos/trash | shares | timeline | album-tree
    if (subPath === "/photos/trash") {
      res.status(200).json({ albums: [], images: [], hasMore: false });
      return;
    }
    if (subPath === "/photos/shares") {
      res.status(200).json({ shares: [] });
      return;
    }
    if (subPath === "/photos/timeline") {
      res.status(200).json({ success: true, images: [], albums: {}, next: null, total: 0, months: [] });
      return;
    }
    if (parts[0] === "photos" && parts[1] === "download-zip") {
      res.status(501).json({
        success: false,
        message: "โหมดชั่วคราวไม่รองรับโหลด ZIP — กรุณากดดาวน์โหลดทีละรูป",
      });
      return;
    }

    // GET /api/temp-r2-photos/image/:id/:variant
    if (parts[0] === "image" && parts.length === 3) {
      const rawId = parts[1];
      const variant = parts[2].toLowerCase();
      if (!ALLOWED_VARIANTS.has(variant)) {
        res.status(400).json({ success: false, message: "Invalid variant" });
        return;
      }
      const tilde = rawId.indexOf("~");
      if (tilde <= 0 || tilde !== rawId.lastIndexOf("~")) {
        res.status(400).json({ success: false, message: "Invalid image ID" });
        return;
      }
      const albumId = rawId.slice(0, tilde);
      const baseId = rawId.slice(tilde + 1);
      if (!isValidAlbumId(albumId) || !isValidBaseId(baseId)) {
        res.status(400).json({ success: false, message: "Invalid image ID" });
        return;
      }

      let variants: Record<string, string> | undefined =
        albumItemsCache.get(albumId)?.byBaseId.get(baseId)?.variants || coverVariantsCache.get(rawId);

      if (!variants) {
        const resList = await listR2(r2, { prefix: `${PHOTOS_PREFIX}${albumId}/${baseId}`, maxKeys: 12 });
        const grouped = groupObjects(resList.objects, albumId);
        const found = grouped.find((m) => m.baseId === baseId);
        if (found) {
          variants = found.variants;
          coverVariantsCache.set(rawId, variants);
        }
      }

      const fileName = variants ? pickVariantFile(variants, variant) : null;
      if (!fileName || !isValidFileName(fileName)) {
        res.status(404).json({ success: false, message: "Not found" });
        return;
      }
      const key = `${PHOTOS_PREFIX}${albumId}/${fileName}`;
      if (!key.startsWith(PHOTOS_PREFIX) || key.includes("..") || key.includes("\\")) {
        res.status(400).json({ success: false, message: "Invalid key" });
        return;
      }
      const download = firstQuery(req.query.download) === "1" || variant === "original";
      const signed = presignR2Get(r2, key, download ? fileName : undefined);
      setSecurityHeaders(res, download ? "private, no-store" : "private, max-age=1200");
      res.redirect(302, signed);
      return;
    }

    res.status(404).json({ success: false, message: "Not found" });
  } catch (err) {
    console.error("[temp-r2-photos]", subPath, err instanceof Error ? err.message : "unknown error");
    res.status(502).json({ success: false, message: "Failed to load from storage" });
  }
}
