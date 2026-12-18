import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_URL, DAY, LINKED_TEXT, bindLine, checkPin, isPin, liffUrl, lineProfileName, logToday, reply, statusText, summaryOf, targetFail, targetLocked, text, tipOf, validSignature, type LineMessage } from "@/lib/line";

export const dynamic = "force-dynamic";

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { type: string; text?: string };
  postback?: { data: string };
}

const HOW_TO_LINK = `ยังไม่ได้เชื่อมกับแอป Next Breath\n1) เปิดแอป > โปรไฟล์ > เชื่อมต่อ LINE ดูรหัส 4 หลักของคุณ (รหัสประจำบัญชี)\n2) พิมพ์รหัสนั้นส่งมาที่แชทนี้ เช่น 1234\n3) ถ้าตั้ง PIN ไว้ บอทจะขอ PIN อีกครั้ง\n\nเปิดแอป: ${APP_URL}`;
const PENDING_MS = 5 * 60 * 1000;
const REQUEST_MS = 10 * 60 * 1000;
// Same reply for an unknown ID and an account without a PIN, so the chat never tells whether an ID exists.
const ASK_APPROVE = "เปิดแอป Next Breath แล้วกดยืนยันการเชื่อม LINE ภายใน 10 นาที\n(ถ้าในแอปไม่มีคำขอ ให้ตรวจรหัส 4 หลักอีกครั้ง)";
const TARGET_LOCKED = "ตอนนี้ยังเชื่อมด้วยรหัสนี้ไม่ได้ กรุณาลองใหม่ในภายหลัง";

const HELP = `พิมพ์คำเหล่านี้ได้เลย\n• บันทึก — บอกจำนวนมวนวันนี้\n• อยากสูบ — ขอความช่วยเหลือ\n• สถานะ — ดูความคืบหน้า\n• เคล็ดลับ — ข้อความให้กำลังใจ\n• ตั้งค่า — ปรับการแจ้งเตือน\n• เลิกเชื่อม — ยกเลิกการเชื่อมต่อ\nหรือกดเมนูด้านล่างแชท`;

type Attempt = { fails: number; lockedUntil: Date | null; pendingUserId: string | null; pendingUntil: Date | null } | null;

const lockedText = (att: Attempt, now: Date) =>
  att?.lockedUntil && att.lockedUntil > now
    ? text(`ใส่รหัสผิดหลายครั้ง กรุณารออีก ${Math.ceil((att.lockedUntil.getTime() - now.getTime()) / 60000)} นาที แล้วลองใหม่`)
    : null;

/** A wrong ID or PIN: count it per LINE account and lock after MAX_FAILS. Also forgets any pending PIN step. */
async function fail(lineUserId: string, att: Attempt, now: Date, msg: string): Promise<LineMessage[]> {
  const fails = (att?.fails ?? 0) + 1;
  const lock = fails >= MAX_FAILS;
  await prisma.lineAttempt.upsert({
    where: { lineUserId },
    update: { fails: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LOCK_MS) : null, pendingUserId: null, pendingUntil: null },
    create: { lineUserId, fails },
  });
  return [text(msg)];
}

async function bind(lineUserId: string, userId: string): Promise<LineMessage[]> {
  await bindLine(lineUserId, userId);
  return [text(LINKED_TEXT), text(HELP)];
}

/** Step 1: the user's own 4-digit display ID. Accounts with a PIN must also send it (step 2). */
async function tryLink(lineUserId: string, displayId: string): Promise<LineMessage[]> {
  const now = new Date();
  const att = await prisma.lineAttempt.findUnique({ where: { lineUserId } });
  const locked = lockedText(att, now);
  if (locked) return [locked];
  if (await targetLocked(displayId, now)) return fail(lineUserId, att, now, TARGET_LOCKED);
  const user = await prisma.user.findUnique({ where: { displayId }, select: { id: true, isDeleted: true, lineLink: { select: { lineUserId: true } }, userPin: { select: { userId: true } } } });
  if (user && !user.isDeleted && user.lineLink?.lineUserId === lineUserId) return [text("บัญชีนี้เชื่อมกับ LINE นี้อยู่แล้ว พิมพ์ \"สถานะ\" เพื่อดูความคืบหน้าได้เลย")];
  await targetFail(displayId, now); // every unconfirmed try counts against the ID; a successful bind clears it
  if (user && !user.isDeleted && user.userPin) {
    // Never take over an account that already has another LINE: the real user must unlink in the app first.
    if (user.lineLink) return [text("บัญชีนี้เชื่อมกับ LINE อื่นอยู่แล้ว ถ้าเป็นของคุณ ให้กดยกเลิกการเชื่อมต่อในแอปก่อน แล้วส่งรหัสใหม่")];
    await prisma.lineAttempt.upsert({
      where: { lineUserId },
      update: { pendingUserId: user.id, pendingUntil: new Date(now.getTime() + PENDING_MS) },
      create: { lineUserId, pendingUserId: user.id, pendingUntil: new Date(now.getTime() + PENDING_MS) },
    });
    return [text("พิมพ์ PIN 4 หลักของบัญชีนี้ (ตั้งไว้ในแอป) เพื่อยืนยันว่าเป็นเจ้าของ")];
  }
  // No PIN: the owner must approve in the app. An unknown ID gets the same reply and counts as a fail.
  // A live request from another LINE is never replaced, so the owner can't approve a name that changed under them.
  const open = user && !user.isDeleted ? await prisma.lineLinkRequest.findUnique({ where: { userId: user.id } }) : null;
  if (user && !user.isDeleted && !(open && open.expiresAt > now && open.lineUserId !== lineUserId)) {
    const req = { lineUserId, lineName: await lineProfileName(lineUserId), expiresAt: new Date(now.getTime() + REQUEST_MS) };
    await prisma.lineLinkRequest.upsert({ where: { userId: user.id }, update: req, create: { userId: user.id, ...req } });
  }
  return fail(lineUserId, att, now, ASK_APPROVE);
}

/** Step 2: the PIN of the account whose ID was just sent. */
async function tryPin(lineUserId: string, pin: string, att: NonNullable<Attempt>): Promise<LineMessage[]> {
  const now = new Date();
  const locked = lockedText(att, now);
  if (locked) return [locked];
  const userId = att.pendingUserId!;
  const r = await checkPin(userId, pin);
  if (r.ok) {
    const other = await prisma.lineLink.findUnique({ where: { userId }, select: { lineUserId: true } });
    if (other && other.lineUserId !== lineUserId) return [text("บัญชีนี้เชื่อมกับ LINE อื่นอยู่แล้ว กดยกเลิกการเชื่อมต่อในแอปก่อน")];
    return bind(lineUserId, userId);
  }
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { displayId: true } });
  if (target) await targetFail(target.displayId, now);
  if (r.wait) await prisma.lineAttempt.update({ where: { lineUserId }, data: { pendingUserId: null, pendingUntil: null } });
  return fail(lineUserId, att, now, r.wait ? "ใส่ PIN ผิดหลายครั้ง กรุณารอสักครู่แล้วลองใหม่" : "PIN ไม่ถูกต้อง ลองส่งรหัส 4 หลักของบัญชีใหม่อีกครั้ง");
}

const SMOKED_CHOICES = [0, 1, 2, 3, 5, 10].map((n) => ({ label: `${n} มวน`, data: `a=smoked&n=${n}`, text: `วันนี้สูบ ${n} มวน` }));

async function act(userId: string, action: string, params: URLSearchParams): Promise<LineMessage[]> {
  switch (action) {
    case "log":
      return [text("วันนี้สูบไปกี่มวน?", SMOKED_CHOICES)];
    case "smoked": {
      const n = Number(params.get("n"));
      if (!Number.isInteger(n) || n < 0 || n > 200) return [text("จำนวนไม่ถูกต้อง")];
      await logToday(userId, { cigarettesSmoked: n });
      return [text(n === 0 ? "บันทึกแล้ว วันนี้ไม่สูบเลย เก่งมาก 💪" : `บันทึกแล้ว วันนี้ ${n} มวน พรุ่งนี้ลองลดลงอีกนิดนะ`)];
    }
    case "craving":
      await logToday(userId, { cravingCount: 1 });
      return [text(`บันทึกความอยากแล้ว ลองทำตามนี้ก่อน\n${tipOf(Date.now())}\n\nต้องการตัวช่วยเพิ่ม เปิดแอปเล่นเกมสั้นๆ ได้: ${APP_URL}`)];
    case "status": {
      const s = await summaryOf(userId);
      return [text(s ? statusText(s) : "ไม่พบข้อมูล")];
    }
    case "tips":
      return [text(tipOf(Date.now() + Math.floor(Math.random() * 8) * DAY))];
    case "settings":
      return [text(`ปรับการแจ้งเตือนได้ที่นี่\n${liffUrl("settings")}`)];
    case "app":
      return [text(`เปิดแอป Next Breath\n${APP_URL}`)];
    case "unlink":
      await prisma.lineLink.deleteMany({ where: { userId } });
      return [text("ยกเลิกการเชื่อมต่อแล้ว จะไม่มีการแจ้งเตือนอีก เชื่อมใหม่ได้ทุกเมื่อด้วยการส่งรหัส 4 หลักประจำบัญชี")];
    default:
      return [text(HELP)];
  }
}

const KEYWORDS: [RegExp, string][] = [
  [/^(บันทึก|log)/i, "log"], [/^(อยาก|craving|sos)/i, "craving"], [/^(สถานะ|status)/i, "status"],
  [/^(เคล็ดลับ|กำลังใจ|tip)/i, "tips"], [/^(ตั้งค่า|setting)/i, "settings"], [/^(แอป|app)/i, "app"], [/^(เลิกเชื่อม|unlink)/i, "unlink"], [/^(ผูก|เชื่อม|link)/i, "link"],
];

async function handle(ev: LineEvent) {
  const lineUserId = ev.source?.userId;
  const token = ev.replyToken;
  if (!lineUserId || !token) return;

  if (ev.type === "follow") {
    await reply(token, [text(`ยินดีต้อนรับสู่ Next Breath 🌿\n${HOW_TO_LINK}`)]);
    return;
  }
  let action = "";
  let params = new URLSearchParams();
  if (ev.type === "postback" && ev.postback) {
    params = new URLSearchParams(ev.postback.data);
    action = params.get("a") || "";
  } else if (ev.type === "message" && ev.message?.type === "text") {
    const t = (ev.message.text || "").trim();
    const att = await prisma.lineAttempt.findUnique({ where: { lineUserId } });
    if (isPin(t) && att?.pendingUserId && att.pendingUntil && att.pendingUntil > new Date()) {
      await reply(token, await tryPin(lineUserId, t, att));
      return;
    }
    const id = t.match(/^(?:(?:ผูก|เชื่อม|link)\s*(?:บัญชี)?\s*)?(\d{4})$/i)?.[1];
    if (id) {
      await reply(token, await tryLink(lineUserId, id));
      return;
    }
    action = KEYWORDS.find(([re]) => re.test(t))?.[1] || "help";
  } else return;

  const link = await prisma.lineLink.findUnique({ where: { lineUserId }, select: { userId: true } });
  if (!link && action === "link") {
    await reply(token, [text("พิมพ์รหัส 4 หลักประจำบัญชีของคุณ (ดูได้ในแอป โปรไฟล์ > เชื่อมต่อ LINE) เช่น 1234")]);
    return;
  }
  if (!link) {
    await reply(token, [text(action === "app" ? `เปิดแอป Next Breath\n${APP_URL}\n\n${HOW_TO_LINK}` : HOW_TO_LINK)]);
    return;
  }
  await reply(token, await act(link.userId, action, params));
}

/** POST /api/line/webhook — LINE Messaging API events. Only requests signed with the channel secret are accepted. */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-line-signature"))) {
    return NextResponse.json({ success: false, error: "Bad signature" }, { status: 401 });
  }
  let events: LineEvent[] = [];
  try {
    events = JSON.parse(raw).events || [];
  } catch {
    return NextResponse.json({ success: false, error: "Bad body" }, { status: 400 });
  }
  // One bad event must not make LINE retry the whole batch.
  for (const ev of events) {
    try {
      await handle(ev);
    } catch (e: any) {
      console.error("line event error:", ev.type, e.message);
    }
  }
  return NextResponse.json({ success: true });
}
