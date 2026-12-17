import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_URL, DAY, liffUrl, logToday, reply, statusText, summaryOf, text, tipOf, validSignature, type LineMessage } from "@/lib/line";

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

const HOW_TO_LINK = `ยังไม่ได้เชื่อมกับแอป Next Breath\n1) เปิดแอป > โปรไฟล์ > เชื่อมต่อ LINE\n2) กด "รับรหัส 4 หลัก"\n3) พิมพ์รหัสนั้นส่งมาที่แชทนี้ (ใช้ได้ 10 นาที)\n\nเปิดแอป: ${APP_URL}`;

const HELP = `พิมพ์คำเหล่านี้ได้เลย\n• บันทึก — บอกจำนวนมวนวันนี้\n• อยากสูบ — ขอความช่วยเหลือ\n• สถานะ — ดูความคืบหน้า\n• เคล็ดลับ — ข้อความให้กำลังใจ\n• ตั้งค่า — ปรับการแจ้งเตือน\n• เลิกเชื่อม — ยกเลิกการเชื่อมต่อ\nหรือกดเมนูด้านล่างแชท`;

async function tryLink(lineUserId: string, code: string): Promise<LineMessage[]> {
  const now = new Date();
  const att = await prisma.lineAttempt.findUnique({ where: { lineUserId } });
  if (att?.lockedUntil && att.lockedUntil > now) {
    return [text(`ใส่รหัสผิดหลายครั้ง กรุณารออีก ${Math.ceil((att.lockedUntil.getTime() - now.getTime()) / 60000)} นาที แล้วลองใหม่`)];
  }
  const row = await prisma.lineLinkCode.findFirst({ where: { code, expiresAt: { gt: now } } });
  if (!row) {
    const fails = (att?.fails ?? 0) + 1;
    const lock = fails >= MAX_FAILS;
    await prisma.lineAttempt.upsert({
      where: { lineUserId },
      update: { fails: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LOCK_MS) : null },
      create: { lineUserId, fails },
    });
    return [text("รหัสไม่ถูกต้องหรือหมดอายุแล้ว กดรับรหัสใหม่ในแอปได้เลย")];
  }
  await prisma.$transaction([
    prisma.lineLink.deleteMany({ where: { lineUserId, userId: { not: row.userId } } }),
    prisma.lineLink.upsert({ where: { userId: row.userId }, update: { lineUserId }, create: { userId: row.userId, lineUserId } }),
    prisma.lineLinkCode.delete({ where: { userId: row.userId } }),
    prisma.lineAttempt.deleteMany({ where: { lineUserId } }),
  ]);
  return [
    text("เชื่อมบัญชีสำเร็จแล้ว 🎉\nจากนี้ฉันจะคอยเตือนและให้กำลังใจ ปรับการแจ้งเตือนได้จากเมนู \"ตั้งค่า\""),
    text(HELP),
  ];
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
      return [text("ยกเลิกการเชื่อมต่อแล้ว จะไม่มีการแจ้งเตือนอีก เชื่อมใหม่ได้ทุกเมื่อด้วยรหัสจากแอป")];
    default:
      return [text(HELP)];
  }
}

const KEYWORDS: [RegExp, string][] = [
  [/^(บันทึก|log)/i, "log"], [/^(อยาก|craving|sos)/i, "craving"], [/^(สถานะ|status)/i, "status"],
  [/^(เคล็ดลับ|กำลังใจ|tip)/i, "tips"], [/^(ตั้งค่า|setting)/i, "settings"], [/^(แอป|app)/i, "app"], [/^(เลิกเชื่อม|unlink)/i, "unlink"],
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
    if (/^\d{4}$/.test(t)) {
      await reply(token, await tryLink(lineUserId, t));
      return;
    }
    action = KEYWORDS.find(([re]) => re.test(t))?.[1] || "help";
  } else return;

  const link = await prisma.lineLink.findUnique({ where: { lineUserId }, select: { userId: true } });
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
