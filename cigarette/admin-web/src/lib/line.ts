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
export const text = (t: string, quick?: { label: string; data: string; text?: string }[]): LineMessage => ({
  type: "text",
  text: t,
  ...(quick && {
    quickReply: {
      items: quick.map((q) => ({
        type: "action",
        action: { type: "postback", label: q.label.slice(0, 20), data: q.data, displayText: q.text ?? q.label },
      })),
    },
  }),
});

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
  const lines = [`สถานะของ ${s.displayName}`];
  lines.push(s.loggedToday ? `วันนี้สูบ ${s.todaySmoked} มวน · อยาก ${s.todayCravings} ครั้ง` : "วันนี้ยังไม่ได้บันทึก");
  if (s.smokeFreeDays !== null) lines.push(`นับจากวันเลิก ${s.smokeFreeDays} วัน`);
  if (s.moneySaved !== null) lines.push(`ประหยัดไปแล้วประมาณ ${s.moneySaved.toLocaleString("th-TH")} บาท`);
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

export const liffUrl = (tab?: string) => `https://liff.line.me/${process.env.LIFF_ID || ""}${tab ? `?tab=${tab}` : ""}`;

export const LINKED_TEXT = "เชื่อมบัญชีสำเร็จแล้ว 🎉\nจากนี้ฉันจะคอยเตือนและให้กำลังใจ ปรับการแจ้งเตือนได้จากเมนู \"ตั้งค่า\"";

// ── Linking ───────────────────────────────────────────────────────────────────────────────────────
/** LINE display name for the approval card, or null when the profile is not available. */
export async function lineProfileName(lineUserId: string): Promise<string | null> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`${API}/profile/${encodeURIComponent(lineUserId)}`, { headers: { Authorization: `Bearer ${token}` } });
    return res.ok ? (((await res.json()) as { displayName?: string }).displayName || null) : null;
  } catch {
    return null;
  }
}

/** Binds one LINE user to one app account and clears every pending step for both. */
export async function bindLine(lineUserId: string, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { displayId: true } });
  await prisma.$transaction([
    prisma.lineLink.deleteMany({ where: { lineUserId, userId: { not: userId } } }),
    prisma.lineLink.upsert({ where: { userId }, update: { lineUserId }, create: { userId, lineUserId } }),
    prisma.lineAttempt.deleteMany({ where: { lineUserId } }),
    prisma.lineLinkRequest.deleteMany({ where: { userId } }),
    ...(user ? [prisma.lineTargetAttempt.deleteMany({ where: { displayId: user.displayId } })] : []),
  ]);
}

// Per target ID, across all LINE users: 10 fails within 1 hour lock that ID for 1 hour.
const TARGET_MAX = 10;
const TARGET_WINDOW = 3600 * 1000;

export async function targetLocked(displayId: string, now = new Date()): Promise<boolean> {
  const row = await prisma.lineTargetAttempt.findUnique({ where: { displayId } });
  return !!row?.lockedUntil && row.lockedUntil > now;
}

/** shortcut: read-then-write, so concurrent fails can be under-counted by a few; use one SQL upsert if that matters. */
export async function targetFail(displayId: string, now = new Date()) {
  const row = await prisma.lineTargetAttempt.findUnique({ where: { displayId } });
  const fresh = !row || now.getTime() - row.windowStart.getTime() > TARGET_WINDOW;
  const fails = fresh ? 1 : row!.fails + 1;
  const lock = fails >= TARGET_MAX;
  const data = {
    fails: lock ? 0 : fails,
    windowStart: fresh || lock ? now : row!.windowStart,
    lockedUntil: lock ? new Date(now.getTime() + TARGET_WINDOW) : row?.lockedUntil ?? null,
  };
  await prisma.lineTargetAttempt.upsert({ where: { displayId }, update: data, create: { displayId, ...data } });
}
