// LINE Official Account helpers: signature check, Messaging API calls, PIN lock, reminder content.
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const API = "https://api.line.me/v2/bot";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app";
export const OA_URL = "https://lin.ee/xwrSHNg";

// ── Trust boundary: is this request really from LINE? ──────────────────────────────────────────
export function validSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !signature) return false;
  const mac = crypto.createHmac("sha256", secret).update(rawBody).digest();
  const given = Buffer.from(signature, "base64");
  return given.length === mac.length && crypto.timingSafeEqual(given, mac);
}

// ── Messaging API ────────────────────────────────────────────────────────────────────────────────
export type LineMessage = Record<string, unknown>;
type Quick = { label: string; data: string; text?: string };
const quickReply = (quick?: Quick[]) =>
  quick && {
    quickReply: {
      items: quick.map((q) => ({ type: "action", action: { type: "postback", label: q.label.slice(0, 20), data: q.data, displayText: q.text ?? q.label } })),
    },
  };

// LINE's own emoji (picked from developers.line.biz/en/docs/messaging-api/emoji-list), written as {key} in message text. Each becomes "$" plus an entry in `emojis`.
// No other "$" and no Unicode emoji may sit before one: LINE counts the index in UTF-16 units, like JS.
export const EMO: Record<string, [string, string]> = {
  hi: ["5ac21e6c040ab15980c9b444", "005"],
  thumb: ["5ac21e6c040ab15980c9b444", "002"],
  clap: ["5ac21e6c040ab15980c9b444", "036"],
  pig: ["5ac21e6c040ab15980c9b444", "073"],
  ok: ["5ac21a18040ab15980c9b43e", "065"],
  no: ["5ac21a18040ab15980c9b43e", "068"],
  warn: ["5ac21a18040ab15980c9b43e", "048"],
  heart: ["5ac21a18040ab15980c9b43e", "071"],
  spark: ["5ac21a18040ab15980c9b43e", "028"],
  fire: ["5ac21a18040ab15980c9b43e", "029"],
  sun: ["5ac21a18040ab15980c9b43e", "043"],
  smoke: ["5ac21a18040ab15980c9b43e", "055"],
  nosmoke: ["5ac21a18040ab15980c9b43e", "054"],
  phone: ["5ac21a18040ab15980c9b43e", "042"],
  mail: ["5ac21a18040ab15980c9b43e", "040"],
  zzz: ["5ac21a18040ab15980c9b43e", "027"],
  smile: ["5ac22a8c031a6752fb806d66", "001"],
  happy: ["5ac22a8c031a6752fb806d66", "002"],
  love: ["5ac22a8c031a6752fb806d66", "008"],
  wink: ["5ac22a8c031a6752fb806d66", "011"],
  party: ["5ac2213e040ab15980c9b447", "035"],
  gift: ["5ac2213e040ab15980c9b447", "027"],
  cake: ["5ac2213e040ab15980c9b447", "007"],
  pray: ["5ac21e6c040ab15980c9b444", "039"],
  heart2: ["5ac21e6c040ab15980c9b444", "053"],
  fist: ["5ac21e6c040ab15980c9b444", "007"],
  fingers: ["5ac21e6c040ab15980c9b444", "004"],
  okhand: ["5ac21e6c040ab15980c9b444", "001"],
  angel: ["5ac22a8c031a6752fb806d66", "019"],
  cry: ["5ac22a8c031a6752fb806d66", "027"],
  sweat: ["5ac22a8c031a6752fb806d66", "014"],
  cool: ["5ac22a8c031a6752fb806d66", "017"],
  sleepy: ["5ac22a8c031a6752fb806d66", "032"],
  balloon: ["5ac2213e040ab15980c9b447", "031"],
  n1: ["5ac21ae3040ab15980c9b440", "053"],
  n2: ["5ac21ae3040ab15980c9b440", "054"],
  n3: ["5ac21ae3040ab15980c9b440", "055"],
  n4: ["5ac21ae3040ab15980c9b440", "056"],
  n5: ["5ac21ae3040ab15980c9b440", "057"],
};

/** Text with {key} LINE emoji (see EMO). Unknown keys stay as written. */
export function say(t: string, quick?: Quick[]): LineMessage {
  const emojis: { index: number; productId: string; emojiId: string }[] = [];
  let out = "";
  for (const part of t.split(/(\{[a-z0-9]+\})/)) {
    const e = /^\{([a-z0-9]+)\}$/.exec(part) && EMO[part.slice(1, -1)];
    if (e) {
      emojis.push({ index: out.length, productId: e[0], emojiId: e[1] });
      out += "$";
    } else out += part.replace(/\$/g, "＄");
  }
  return { type: "text", text: out, ...(emojis.length && { emojis: emojis.slice(0, 20) }), ...quickReply(quick) };
}

async function call(path: string, body: unknown): Promise<number> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    console.warn("LINE_CHANNEL_ACCESS_TOKEN is not set");
    return 0;
  }
  const res = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error(`LINE ${path} failed`, res.status, (await res.text()).slice(0, 200));
  return res.status;
}
export const reply = (replyToken: string, messages: LineMessage[]) => call("message/reply", { replyToken, messages: messages.slice(0, 5) });
/** LINE's "..." typing animation in a 1:1 chat while a reply is being prepared (stops when the reply arrives). */
export const loading = (chatId: string) => call("chat/loading/start", { chatId, loadingSeconds: 5 });
export const push = (to: string, messages: LineMessage[]) => call("message/push", { to, messages: messages.slice(0, 5) });

/** Checks a LIFF id token with LINE and returns the LINE user id, or null. */
export async function lineUserFromIdToken(idToken: string): Promise<string | null> {
  const clientId = process.env.LINE_LOGIN_CHANNEL_ID;
  if (!clientId || !idToken) return null;
  const res = await fetch("https://api.line.me/oauth2/v2.1/verify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: idToken, client_id: clientId }),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { sub?: string };
  return j.sub || null;
}

// ── Time (Bangkok, UTC+7) ─────────────────────────────────────────────────────────────────────────
const BKK = 7 * 3600 * 1000;
export function bkkNow(now = new Date()) {
  const t = new Date(now.getTime() + BKK);
  return { hour: t.getUTCHours(), minute: t.getUTCMinutes(), day: Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) };
}
export const bkkDay = (d: Date) => bkkNow(d).day;
export const DAY = 86400000;

// ── 4-digit PIN with lockout ──────────────────────────────────────────────────────────────────────
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
export const isPin = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);

export async function setPin(userId: string, pin: string) {
  const hash = await bcrypt.hash(pin, 10);
  await prisma.userPin.upsert({ where: { userId }, update: { hash, fails: 0, lockedUntil: null }, create: { userId, hash } });
}

/** ok=true when the PIN matches (or none is set). Otherwise wait = seconds to retry when locked. */
export async function checkPin(userId: string, pin: unknown): Promise<{ ok: boolean; hasPin: boolean; wait?: number }> {
  const row = await prisma.userPin.findUnique({ where: { userId } });
  if (!row) return { ok: true, hasPin: false };
  const now = Date.now();
  if (row.lockedUntil && row.lockedUntil.getTime() > now) return { ok: false, hasPin: true, wait: Math.ceil((row.lockedUntil.getTime() - now) / 1000) };
  if (pin === undefined || pin === null || pin === "") return { ok: false, hasPin: true }; // asking, not guessing
  if (isPin(pin) && (await bcrypt.compare(pin, row.hash))) {
    if (row.fails) await prisma.userPin.update({ where: { userId }, data: { fails: 0, lockedUntil: null } });
    return { ok: true, hasPin: true };
  }
  const fails = row.fails + 1;
  const lock = fails >= MAX_FAILS;
  await prisma.userPin.update({ where: { userId }, data: { fails: lock ? 0 : fails, lockedUntil: lock ? new Date(now + LOCK_MS) : null } });
  return { ok: false, hasPin: true, wait: lock ? LOCK_MS / 1000 : undefined };
}

// ── What a user sees: status, tips ────────────────────────────────────────────────────────────────
export const TIPS = [
  "ความอยากบุหรี่อยู่แค่ 3–5 นาที ลองดื่มน้ำเย็นๆ หรือหายใจเข้าลึกๆ 10 ครั้ง แล้วมันจะผ่านไป",
  "ล้างหน้า แปรงฟัน หรือเดินสั้นๆ 5 นาที ช่วยตัดวงจรความอยากได้ดี",
  "เคี้ยวหมากฝรั่งหรือกินผลไม้ชิ้นเล็กๆ เมื่อมือและปากอยากหาอะไรทำ",
  "นึกถึงเหตุผลที่คุณอยากเลิก แล้วเปิดแอปเล่นเกมสั้นๆ ให้ใจนิ่งก่อนค่อยตัดสินใจ",
  "เลี่ยงช่วงเวลาและที่ที่เคยสูบ เช่น หลังอาหาร ลองลุกไปทำอย่างอื่นแทน",
  "พลาดไปมวนหนึ่งไม่ได้แปลว่าล้มเหลว บันทึกไว้แล้วเริ่มต้นใหม่ได้ทันที",
  "บอกคนใกล้ชิดว่ากำลังเลิก กำลังใจจากคนรอบข้างช่วยได้มากกว่าที่คิด",
  "เก็บเงินที่ไม่ได้ซื้อบุหรี่ไว้ แล้วตั้งรางวัลให้ตัวเองสัปดาห์ละครั้ง",
];
export const tipOf = (day: number) => TIPS[Math.floor(day / DAY) % TIPS.length];

export interface Summary {
  displayName: string;
  todaySmoked: number | null;
  todayCravings: number;
  loggedToday: boolean;
  daysSinceLog: number | null;
  smokeFreeDays: number | null;
  moneySaved: number | null;
}

export async function summaryOf(userId: string): Promise<Summary | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { displayName: true, quitDate: true, cigarettesPerDay: true, pricePerPack: true, cigarettesPerPack: true, createdAt: true },
  });
  if (!user) return null;
  const today = bkkNow().day;
  const last = await prisma.dailyLog.findFirst({ where: { userId }, orderBy: { logDate: "desc" } });
  const logged = !!last && bkkDay(last.logDate) === today;
  const quitDays = user.quitDate ? Math.max(0, Math.floor((today - bkkDay(user.quitDate)) / DAY)) : null;
  const unit = user.pricePerPack && user.cigarettesPerPack ? user.pricePerPack / user.cigarettesPerPack : 0;
  return {
    displayName: user.displayName,
    todaySmoked: logged ? last!.cigarettesSmoked : null,
    todayCravings: logged ? last!.cravingCount : 0,
    loggedToday: logged,
    daysSinceLog: last ? Math.max(0, Math.floor((today - bkkDay(last.logDate)) / DAY)) : null,
    smokeFreeDays: quitDays,
    moneySaved: quitDays !== null && user.cigarettesPerDay && unit ? Math.round(quitDays * user.cigarettesPerDay * unit) : null,
  };
}

export function statusText(s: Summary): string {
  const lines = [`สถานะของคุณ ${s.displayName}`, ""];
  lines.push(s.loggedToday ? `{ok} วันนี้สูบ ${s.todaySmoked} มวน\n{heart} อยากสูบ ${s.todayCravings} ครั้ง` : "{warn} วันนี้ยังไม่ได้บันทึก");
  if (s.smokeFreeDays !== null) lines.push(`{fire} เลิกมาแล้ว ${s.smokeFreeDays} วัน`);
  if (s.moneySaved !== null) lines.push(`{pig} ประหยัดได้ประมาณ ${s.moneySaved.toLocaleString("th-TH")} บาท`);
  return lines.join("\n");
}

/** Link settings a user may change, with the allowed range of each. */
export const SETTING_FIELDS = {
  enabled: "bool", remindNoLog: "bool", remindCraving: "bool", remindQuote: "bool", remindMilestone: "bool",
  noLogDays: [1, 30], remindHour: [0, 23], remindMinute: [0, 59], cravingHour: [0, 23], quoteHour: [0, 23],
  quietStartHour: [0, 23], quietEndHour: [0, 23],
} as const;

export function cleanSettings(body: Record<string, unknown>): Record<string, boolean | number> | null {
  const out: Record<string, boolean | number> = {};
  for (const [k, rule] of Object.entries(SETTING_FIELDS)) {
    const v = body[k];
    if (v === undefined) continue;
    if (rule === "bool") {
      if (typeof v !== "boolean") return null;
    } else if (!Number.isInteger(v) || (v as number) < rule[0] || (v as number) > rule[1]) return null;
    out[k] = v as boolean | number;
  }
  return out;
}

export const MILESTONES = [1, 3, 7, 14, 30, 60, 90, 180, 365];

/** Adds to today's log (Bangkok date), like POST /api/logs. */
export async function logToday(userId: string, d: { cigarettesSmoked?: number; cravingCount?: number }) {
  const t = new Date(bkkNow().day);
  return prisma.dailyLog.upsert({
    where: { userId_logDate: { userId, logDate: t } },
    update: { ...(d.cigarettesSmoked !== undefined && { cigarettesSmoked: d.cigarettesSmoked }), ...(d.cravingCount && { cravingCount: { increment: d.cravingCount } }) },
    create: { userId, logDate: t, cigarettesSmoked: d.cigarettesSmoked ?? 0, cravingCount: d.cravingCount ?? 0 },
  });
}

export const liffUrl = (to?: string) => `https://liff.line.me/${process.env.LIFF_ID || ""}${to ? `?to=${to}` : ""}`;

// ── Linking ───────────────────────────────────────────────────────────────────────────────────────
/** Binds one LINE user to one app account (moving it from any other LINE). Returns the LINE it was moved from. */
export async function bindLine(lineUserId: string, userId: string): Promise<string | null> {
  const old = await prisma.lineLink.findUnique({ where: { userId }, select: { lineUserId: true } });
  await prisma.$transaction([
    prisma.lineLink.deleteMany({ where: { lineUserId, userId: { not: userId } } }),
    prisma.lineLink.upsert({ where: { userId }, update: { lineUserId }, create: { userId, lineUserId } }),
    prisma.lineAttempt.deleteMany({ where: { lineUserId } }),
  ]);
  return old && old.lineUserId !== lineUserId ? old.lineUserId : null;
}

// Wrong link codes per LINE account: 5 lock it for 15 minutes. The brake on guessing other people's codes.
const LINK_MAX_FAILS = 5;
const LINK_LOCK_MS = 15 * 60 * 1000;
export const MOVED_TEXT = "บัญชี Next Breath ของคุณ\nถูกเชื่อมกับ LINE อื่นแล้ว {warn}\n\nถ้าไม่ใช่คุณ พิมพ์รหัสเชื่อม LINE จากแอป\nส่งมาที่นี่ เพื่อเชื่อมกลับได้เลย";

export type LinkResult =
  | { status: "ok"; userId: string; name: string; already: boolean }
  | { status: "locked"; mins: number }
  | { status: "bad" };

/** Links a LINE account by the app's link code (ab1234), used by both the chat and the LIFF sign-in. */
export async function linkByCode(lineUserId: string, raw: string): Promise<LinkResult> {
  const code = raw.replace(/\s/g, "").toLowerCase();
  const now = new Date();
  const att = await prisma.lineAttempt.findUnique({ where: { lineUserId } });
  if (att?.lockedUntil && att.lockedUntil > now) return { status: "locked", mins: Math.ceil((att.lockedUntil.getTime() - now.getTime()) / 60000) };
  const user = /^[a-z]{2}\d{4}$/.test(code)
    ? await prisma.user.findUnique({ where: { lineCode: code }, select: { id: true, isDeleted: true, displayName: true, lineLink: { select: { lineUserId: true } } } })
    : null;
  if (!user || user.isDeleted) {
    const fails = (att?.fails ?? 0) + 1;
    const lock = fails >= LINK_MAX_FAILS;
    const data = { fails: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LINK_LOCK_MS) : null };
    await prisma.lineAttempt.upsert({ where: { lineUserId }, update: data, create: { lineUserId, ...data } });
    return lock ? { status: "locked", mins: LINK_LOCK_MS / 60000 } : { status: "bad" };
  }
  if (user.lineLink?.lineUserId === lineUserId) return { status: "ok", userId: user.id, name: user.displayName, already: true };
  const moved = await bindLine(lineUserId, user.id);
  // The account's previous LINE stops getting reminders: tell it, so a real owner notices a link they did not make.
  if (moved) await push(moved, [say(MOVED_TEXT)]).catch(() => 0);
  return { status: "ok", userId: user.id, name: user.displayName, already: false };
}
