import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_URL, DAY, bindLine, liffUrl, logToday, push, reply, say, statusText, summaryOf, tipOf, validSignature, type LineMessage } from "@/lib/line";

export const dynamic = "force-dynamic";

// Wrong IDs per LINE account: the only brake on guessing other people's 4-digit IDs.
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { type: string; text?: string };
  postback?: { data: string };
}

const STEPS = `{n1} เปิดแอป Next Breath\n{n2} แตะ "โปรไฟล์" ดูรหัสผู้ใช้ 4 หลัก\n{n3} พิมพ์รหัสนั้นส่งมาที่นี่ เช่น 1234`;
const WELCOME = `สวัสดี! ยินดีต้อนรับสู่ Next Breath {hi}\n\nเชื่อมกับแอปง่ายๆ 3 ขั้น\n${STEPS}\n\nแค่นี้ก็เสร็จ {ok}`;
const HOW_TO_LINK = `ยังไม่ได้เชื่อมกับแอป {warn}\n\n${STEPS}`;

const MENU = [
  { label: "บันทึกวันนี้", data: "a=log" },
  { label: "อยากสูบ", data: "a=craving" },
  { label: "สถานะ", data: "a=status" },
  { label: "กำลังใจ", data: "a=tips" },
  { label: "ตั้งค่า", data: "a=settings" },
  { label: "เปิดแอป", data: "a=app" },
];
const OPEN_APP = [{ label: "เปิดแอป", data: "a=app" }];

const HELP = `เลือกได้เลย {smile}\n\n{n1} บันทึก : วันนี้สูบกี่มวน\n{n2} อยากสูบ : ขอตัวช่วยตอนนี้\n{n3} สถานะ : ดูความคืบหน้า\n{n4} กำลังใจ : รับข้อความดีๆ\n{n5} ตั้งค่า : ปรับการแจ้งเตือน\n\nกดปุ่มด้านล่าง หรือพิมพ์คำนั้นก็ได้`;

/** The user's own 4-digit ID links right away. Sending another ID later moves this LINE to that account. */
async function tryLink(lineUserId: string, displayId: string): Promise<LineMessage[]> {
  const now = new Date();
  const att = await prisma.lineAttempt.findUnique({ where: { lineUserId } });
  if (att?.lockedUntil && att.lockedUntil > now) {
    const mins = Math.ceil((att.lockedUntil.getTime() - now.getTime()) / 60000);
    return [say(`ใส่รหัสผิดหลายครั้ง {warn}\nรออีก ${mins} นาที แล้วลองใหม่นะ`)];
  }
  const user = await prisma.user.findUnique({ where: { displayId }, select: { id: true, isDeleted: true, displayName: true, lineLink: { select: { lineUserId: true } } } });
  if (!user || user.isDeleted) {
    const fails = (att?.fails ?? 0) + 1;
    const lock = fails >= MAX_FAILS;
    const data = { fails: lock ? 0 : fails, lockedUntil: lock ? new Date(now.getTime() + LOCK_MS) : null };
    await prisma.lineAttempt.upsert({ where: { lineUserId }, update: data, create: { lineUserId, ...data } });
    return [say(`ไม่พบรหัส ${displayId} {no}\n\nลองดูรหัสอีกครั้งในแอป\nที่หน้า "โปรไฟล์"`, OPEN_APP)];
  }
  if (user.lineLink?.lineUserId === lineUserId) return [say("บัญชีนี้เชื่อมกับ LINE นี้อยู่แล้ว {ok}", MENU)];
  const moved = await bindLine(lineUserId, user.id);
  if (moved) {
    // The account's previous LINE stops getting reminders: tell it, so a real owner notices a link they did not make.
    await push(moved, [say(`บัญชี Next Breath ของคุณ\nถูกเชื่อมกับ LINE อื่นแล้ว {warn}\n\nถ้าไม่ใช่คุณ พิมพ์รหัสผู้ใช้ 4 หลัก\nส่งมาที่นี่ เพื่อเชื่อมกลับได้เลย`)]);
  }
  return [say(`เชื่อมสำเร็จแล้ว! {party}\n\nสวัสดีคุณ ${user.displayName}\nจากนี้เราจะคอยเตือนและเป็นกำลังใจให้นะ {heart}\n\nเริ่มได้เลย กดปุ่มด้านล่าง`, MENU)];
}

const SMOKED_CHOICES = [0, 1, 2, 3, 5, 10].map((n) => ({ label: `${n} มวน`, data: `a=smoked&n=${n}`, text: `วันนี้สูบ ${n} มวน` }));

async function act(userId: string, action: string, params: URLSearchParams): Promise<LineMessage[]> {
  switch (action) {
    case "log":
      return [say("วันนี้สูบไปกี่มวน? {smoke}\n\nกดเลือกด้านล่างได้เลย", SMOKED_CHOICES)];
    case "smoked": {
      const n = Number(params.get("n"));
      if (!Number.isInteger(n) || n < 0 || n > 200) return [say("จำนวนไม่ถูกต้อง {no}", SMOKED_CHOICES)];
      await logToday(userId, { cigarettesSmoked: n });
      return [say(n === 0 ? "บันทึกแล้ว {ok}\n\nวันนี้ไม่สูบเลย เก่งมาก! {thumb}" : `บันทึกแล้ว {ok}\n\nวันนี้ ${n} มวน\nพรุ่งนี้ลองลดอีกนิดนะ {heart}`, MENU)];
    }
    case "craving":
      await logToday(userId, { cravingCount: 1 });
      return [
        say(`ไม่เป็นไรนะ เราอยู่ตรงนี้ {heart}\n\nความอยากจะผ่านไปใน 3-5 นาที\nลองทำตามนี้\n{n1} ดื่มน้ำเย็น 1 แก้ว\n{n2} หายใจลึกๆ 10 ครั้ง\n{n3} ลุกเดินสั้นๆ\n\n{spark} ${tipOf(Date.now())}`, [
          { label: "เล่นเกมในแอป", data: "a=app" },
          { label: "สถานะ", data: "a=status" },
        ]),
      ];
    case "status": {
      const s = await summaryOf(userId);
      if (!s) return [say("ไม่พบข้อมูล {no}")];
      return [say(statusText(s), s.loggedToday ? MENU : [{ label: "บันทึกวันนี้", data: "a=log" }, ...MENU.slice(1)])];
    }
    case "tips":
      return [say(`กำลังใจวันนี้ {spark}\n\n${tipOf(Date.now() + Math.floor(Math.random() * 8) * DAY)}`, MENU)];
    case "settings":
      return [say(`ปรับการแจ้งเตือนได้ที่นี่ {mail}\n\n${liffUrl("settings")}`)];
    case "app":
      return [say(`เปิดแอป Next Breath {phone}\n\n${APP_URL}`)];
    case "link":
      return [say(`อยากเชื่อมบัญชีอื่น?\nพิมพ์รหัสผู้ใช้ 4 หลักส่งมาได้เลย {smile}`)];
    case "unlink":
      await prisma.lineLink.deleteMany({ where: { userId } });
      return [say(`ยกเลิกการเชื่อมแล้ว {ok}\nจะไม่มีการแจ้งเตือนอีก\n\nอยากเชื่อมใหม่?\nพิมพ์รหัสผู้ใช้ 4 หลักมาได้เลย {smile}`)];
    default:
      return [say(HELP, MENU)];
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
    await reply(token, [say(WELCOME, OPEN_APP)]);
    return;
  }
  let action = "";
  let params = new URLSearchParams();
  if (ev.type === "postback" && ev.postback) {
    params = new URLSearchParams(ev.postback.data);
    action = params.get("a") || "";
  } else if (ev.type === "message" && ev.message?.type === "text") {
    const t = (ev.message.text || "").trim();
    const id = t.match(/^(?:(?:ผูก|เชื่อม|link)\s*(?:บัญชี)?\s*)?(\d{4})$/i)?.[1];
    if (id) {
      await reply(token, await tryLink(lineUserId, id));
      return;
    }
    action = KEYWORDS.find(([re]) => re.test(t))?.[1] || "help";
  } else return;

  const link = await prisma.lineLink.findUnique({ where: { lineUserId }, select: { userId: true } });
  if (!link) {
    await reply(token, [say(action === "app" ? `เปิดแอป Next Breath {phone}\n${APP_URL}\n\n${HOW_TO_LINK}` : HOW_TO_LINK, OPEN_APP)]);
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
