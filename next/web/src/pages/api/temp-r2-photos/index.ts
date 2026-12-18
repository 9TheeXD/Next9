// TEMPORARY FILE — Read-only Cloudflare R2 photo browser proxy while Turso DB is waiting to be merged.
// Does NOT modify or touch any existing route, middleware, or database.
// To remove completely later:
//   rm -rf next/web/src/pages/api/temp-r2-photos next/web/src/app/temp-r2-photos

import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "node:crypto";

export const config = {
  maxDuration: 30,
};

const PHOTOS_PREFIX = "next9/photos/";
const COOKIE_NAME = "temp_r2_photos_sess";
const SESSION_TTL_SEC = 12 * 60 * 60; // 12 hours
const PRESIGN_TTL_SEC = 30 * 60; // 30 minutes
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

const ALBUM_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const FILE_NAME_RE = /^[a-zA-Z0-9._-]{1,255}$/;
const VARIANT_RE = /^(.+)_(thumb|sd|medium|4k|original|preview)(\.[^.]+)$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|m4v|avi)$/i;
const IMAGE_EXT_RE = /\.(webp|jpe?g|png|gif|avif|heic|heif)$/i;

// Simple in-memory login rate limiter (per serverless instance).
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 12;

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
  size: number;
}

interface ListResult {
  prefixes: string[];
  objects: R2Object[];
  isTruncated: boolean;
  nextCursor: string | null;
}

export interface TempAlbumSummary {
  id: string;
  coverFile: string | null;
  lastModified: string | null;
}

export interface TempMediaItem {
  id: string;
  thumbFile: string | null;
  viewFile: string;
  originalFile: string;
  isVideo: boolean;
  size: number;
  lastModified: string;
}

function getR2Config(): R2Config | null {
  const accountId = (process.env.CF_ACCOUNT_ID || "").trim();
  const accessKey = (process.env.R2_ACCESS_KEY || "").trim();
  const secretKey = (process.env.R2_SECRET_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "assets").trim();
  if (!accountId || !accessKey || !secretKey || !bucket) return null;
  return {
    accountId,
    accessKey,
    secretKey,
    bucket,
    host: `${accountId}.r2.cloudflarestorage.com`,
  };
}

function getSigningKey(): Buffer | null {
  const albumSecret = (process.env.ALBUM_TOKEN_SECRET || "").trim();
  if (albumSecret.length >= 16) {
    return crypto.createHash("sha256").update(`temp-r2-photos:v1:${albumSecret}`).digest();
  }
  const r2Secret = (process.env.R2_SECRET_KEY || "").trim();
  if (r2Secret.length >= 16) {
    return crypto.createHash("sha256").update(`temp-r2-photos:v1:${r2Secret}`).digest();
  }
  return null;
}

function getAllowedPasswords(): string[] {
  const candidates = [process.env.PHOTOS_PASSWORD, process.env.ADMIN_PASSWORD]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0);
  return candidates;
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
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const padded = payload.replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(Buffer.from(padded, "base64").toString("utf8")) as { exp?: unknown };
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
    const part = parts[i];
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function isSecureRequest(req: NextApiRequest): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  if (proto === "https") return true;
  return process.env.NODE_ENV === "production";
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
    const expectedHost = Array.isArray(host) ? host[0] : host;
    return parsed.host === expectedHost;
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

function rfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function deriveSigningKey(secretKey: string, dateStamp: string): Buffer {
  const kDate = hmac(Buffer.from("AWS4" + secretKey), dateStamp);
  const kRegion = hmac(kDate, "auto");
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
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

export function parseListObjectsXml(xml: string): ListResult {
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
    const size = Number(extractTag(cm[1], "Size") || "0") || 0;
    const slash = key.lastIndexOf("/");
    const name = slash >= 0 ? key.slice(slash + 1) : key;
    objects.push({ key, name, lastModified, size });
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
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const resp = await fetch(`https://${cfg.host}${canonicalUri}?${canonicalQuery}`, {
    method: "GET",
    headers: {
      Host: cfg.host,
      "x-amz-content-sha256": EMPTY_SHA256,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
  });
  if (!resp.ok) {
    throw new Error(`R2 list failed with status ${resp.status}`);
  }
  const xml = await resp.text();
  return parseListObjectsXml(xml);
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

export function isValidAlbumId(v: string): boolean {
  return ALBUM_ID_RE.test(v);
}

export function isValidFileName(v: string): boolean {
  return FILE_NAME_RE.test(v) && !v.includes("..") && !v.startsWith(".");
}

function pickCover(objects: R2Object[]): { coverFile: string | null; lastModified: string | null } {
  let thumb: string | null = null;
  let sd: string | null = null;
  let medium: string | null = null;
  let fallback: string | null = null;
  let latest: string | null = null;

  for (let i = 0; i < objects.length; i += 1) {
    const o = objects[i];
    if (!isValidFileName(o.name)) continue;
    if (o.lastModified && (!latest || o.lastModified > latest)) latest = o.lastModified;
    const m = VARIANT_RE.exec(o.name);
    if (m) {
      const kind = m[2].toLowerCase();
      const ext = m[3].toLowerCase();
      if (kind === "thumb" && !thumb) thumb = o.name;
      else if (kind === "sd" && !sd) sd = o.name;
      else if (kind === "medium" && !medium && IMAGE_EXT_RE.test(ext)) medium = o.name;
      else if (kind === "original" && !fallback && IMAGE_EXT_RE.test(ext)) fallback = o.name;
    } else if (!fallback && IMAGE_EXT_RE.test(o.name)) {
      fallback = o.name;
    }
  }
  return { coverFile: thumb || sd || medium || fallback, lastModified: latest };
}

export function groupAlbumObjects(objects: R2Object[], albumId: string): TempMediaItem[] {
  const expectedPrefix = `${PHOTOS_PREFIX}${albumId}/`;
  const map = new Map<
    string,
    {
      variants: Record<string, R2Object>;
      latest: string;
      maxSize: number;
    }
  >();

  for (let i = 0; i < objects.length; i += 1) {
    const o = objects[i];
    if (!o.key.startsWith(expectedPrefix)) continue;
    const rel = o.key.slice(expectedPrefix.length);
    if (!rel || rel.includes("/") || !isValidFileName(rel)) continue;

    const m = VARIANT_RE.exec(rel);
    const baseId = m ? m[1] : rel;
    const kind = m ? m[2].toLowerCase() : "original";

    let group = map.get(baseId);
    if (!group) {
      group = { variants: {}, latest: o.lastModified, maxSize: o.size };
      map.set(baseId, group);
    }
    if (!group.variants[kind] || o.size > group.variants[kind].size) {
      group.variants[kind] = o;
    }
    if (o.lastModified > group.latest) group.latest = o.lastModified;
    if (o.size > group.maxSize) group.maxSize = o.size;
  }

  const items: TempMediaItem[] = [];
  const entries = Array.from(map.entries());
  for (let i = 0; i < entries.length; i += 1) {
    const [id, g] = entries[i];
    const v = g.variants;
    const original = v.original || v["4k"] || v.medium || v.sd || v.thumb || v.preview;
    if (!original) continue;
    const isVideo = VIDEO_EXT_RE.test(original.name);
    const thumb = v.thumb || v.sd || (!isVideo ? v.medium || v.original : null);
    const view = isVideo ? original : v.medium || v.sd || v["4k"] || original;
    items.push({
      id,
      thumbFile: thumb ? thumb.name : null,
      viewFile: view.name,
      originalFile: original.name,
      isVideo,
      size: original.size || g.maxSize,
      lastModified: g.latest,
    });
  }

  items.sort((a, b) => (a.lastModified < b.lastModified ? 1 : a.lastModified > b.lastModified ? -1 : 0));
  return items;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let idx = 0;
  async function worker(): Promise<void> {
    while (idx < items.length) {
      const current = idx;
      idx += 1;
      results[current] = await fn(items[current]);
    }
  }
  const workers: Promise<void>[] = [];
  const count = Math.min(limit, items.length);
  for (let i = 0; i < count; i += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

function firstQuery(val: string | string[] | undefined): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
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

  if (req.method === "POST") {
    if (!checkSameOrigin(req)) {
      res.status(403).json({ success: false, message: "Forbidden" });
      return;
    }
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as {
      action?: unknown;
      password?: unknown;
    };

    if (body.action === "logout") {
      setSessionCookie(req, res, "", 0);
      res.status(200).json({ success: true });
      return;
    }

    if (body.action === "login") {
      const allowed = getAllowedPasswords();
      if (allowed.length === 0) {
        res.status(503).json({ success: false, message: "Password login is not configured" });
        return;
      }
      const ip = clientIp(req);
      if (!checkLoginRateLimit(ip)) {
        res.status(429).json({ success: false, message: "Too many login attempts" });
        return;
      }
      const password = typeof body.password === "string" ? body.password : "";
      const matched = password.length > 0 && allowed.some((p) => safeEqual(password, p));
      if (!matched) {
        res.status(401).json({ success: false, message: "รหัสผ่านไม่ถูกต้อง" });
        return;
      }
      setSessionCookie(req, res, createSessionToken(signingKey), SESSION_TTL_SEC);
      res.status(200).json({ success: true });
      return;
    }

    res.status(400).json({ success: false, message: "Invalid action" });
    return;
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, POST");
    res.status(405).json({ success: false, message: "Method not allowed" });
    return;
  }

  const cookies = parseCookies(req.headers.cookie);
  const authed = verifySessionToken(cookies[COOKIE_NAME], signingKey);
  const action = firstQuery(req.query.action);

  if (action === "me") {
    if (!authed) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.status(200).json({ authenticated: true });
    return;
  }

  if (!authed) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }

  try {
    if (action === "albums") {
      const cursor = firstQuery(req.query.cursor);
      const listing = await listR2(r2, {
        prefix: PHOTOS_PREFIX,
        delimiter: "/",
        maxKeys: 36,
        cursor: cursor || undefined,
      });

      const albumIds = listing.prefixes
        .filter((p) => p.startsWith(PHOTOS_PREFIX) && p.endsWith("/"))
        .map((p) => p.slice(PHOTOS_PREFIX.length, -1))
        .filter((id) => isValidAlbumId(id));

      const albums = await mapWithConcurrency<string, TempAlbumSummary>(albumIds, 8, async (id) => {
        try {
          const sample = await listR2(r2, { prefix: `${PHOTOS_PREFIX}${id}/`, maxKeys: 12 });
          const { coverFile, lastModified } = pickCover(sample.objects);
          return { id, coverFile, lastModified };
        } catch {
          return { id, coverFile: null, lastModified: null };
        }
      });

      res.status(200).json({
        success: true,
        albums,
        isTruncated: listing.isTruncated,
        nextCursor: listing.nextCursor,
      });
      return;
    }

    if (action === "album") {
      const albumId = firstQuery(req.query.album);
      if (!isValidAlbumId(albumId)) {
        res.status(400).json({ success: false, message: "Invalid album ID" });
        return;
      }
      const cursor = firstQuery(req.query.cursor);
      const listing = await listR2(r2, {
        prefix: `${PHOTOS_PREFIX}${albumId}/`,
        maxKeys: 1000,
        cursor: cursor || undefined,
      });
      const items = groupAlbumObjects(listing.objects, albumId);
      res.status(200).json({
        success: true,
        albumId,
        items,
        isTruncated: listing.isTruncated,
        nextCursor: listing.nextCursor,
      });
      return;
    }

    if (action === "file") {
      const albumId = firstQuery(req.query.album);
      const file = firstQuery(req.query.file);
      const download = firstQuery(req.query.download) === "1";
      if (!isValidAlbumId(albumId) || !isValidFileName(file)) {
        res.status(400).json({ success: false, message: "Invalid file path" });
        return;
      }
      const key = `${PHOTOS_PREFIX}${albumId}/${file}`;
      if (!key.startsWith(PHOTOS_PREFIX) || key.includes("..") || key.includes("\\")) {
        res.status(400).json({ success: false, message: "Invalid file path" });
        return;
      }
      const signedUrl = presignR2Get(r2, key, download ? file : undefined);
      setSecurityHeaders(res, download ? "private, no-store" : "private, max-age=1200");
      res.redirect(302, signedUrl);
      return;
    }

    res.status(400).json({ success: false, message: "Invalid action" });
  } catch (err) {
    console.error("[temp-r2-photos]", action, err instanceof Error ? err.message : "unknown error");
    res.status(502).json({ success: false, message: "Failed to load from storage" });
  }
}
