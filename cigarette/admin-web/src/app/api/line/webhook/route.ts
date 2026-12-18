import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bkkNow, liffUrl, linkByCode, loading, logToday, reply, say, statusText, summaryOf, validSignature, type LineMessage } from "@/lib/line";
import { cheerText, cravingText, factsOf, loggedText } from "@/lib/line-pick";

export const dynamic = "force-dynamic";

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { type: string; text?: string };
  postback?: { data: string };
}

const STEPS = `{n1} เปิดแอป Next Breath\n{n2} แตะ "โปรไฟล์" ดูรหัสเชื่อม LINE\n{n3} พิมพ์รหัสนั้นส่งมาที่นี่ เช่น ab1234`;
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

/** The account's link code (e.g. ab1234) links right away. Sending another code later moves this LINE to that account. */
async function tryLink(lineUserId: string, code: string): Promise<LineMessage[]> {
  const r = await linkByCode(lineUserId, code);
  if (r.status === "locked") return [say(`ใส่รหัสผิดหลายครั้ง {warn}\nรออีก ${r.mins} นาที แล้วลองใหม่นะ`)];
  if (r.status === "bad") return [say(`ไม่พบรหัส ${code} {no}\n\nลองดูรหัสอีกครั้งในแอป\nที่หน้า "โปรไฟล์"`, OPEN_APP)];
  if (r.already) return [say("บัญชีนี้เชื่อมกับ LINE นี้อยู่แล้ว {ok}", MENU)];
  return [say(`เชื่อมสำเร็จแล้ว! {party}\n\nสวัสดีคุณ ${r.name}\nจากนี้เราจะคอยเตือนและเป็นกำลังใจให้นะ {heart}\n\nเริ่มได้เลย กดปุ่มด้านล่าง`, MENU)];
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
      const f = await factsOf(userId);
      return [say(f ? loggedText(f, n) : "บันทึกแล้ว {ok}", MENU)];
    }
    case "craving": {
      await logToday(userId, { cravingCount: 1 });
      const f = await factsOf(userId);
      return [
        say(f ? cravingText(f, bkkNow().hour) : "ไม่เป็นไรนะ เราอยู่ตรงนี้ {heart}", [
          { label: "เล่นเกมในแอป", data: "a=app" },
          { label: "สถานะ", data: "a=status" },
        ]),
      ];
    }
    case "status": {
      const s = await summaryOf(userId);
      if (!s) return [say("ไม่พบข้อมูล {no}")];
      return [say(statusText(s), s.loggedToday ? MENU : [{ label: "บันทึกวันนี้", data: "a=log" }, ...MENU.slice(1)])];
    }
    case "tips": {
      const f = await factsOf(userId);
      return [say(f ? cheerText(f) : "เป็นกำลังใจให้นะ {heart}", MENU)];
    }
    case "settings":
      return [say(`ปรับการแจ้งเตือนได้ที่นี่ {mail}\n\n${liffUrl("line-settings")}`)];
    case "app":
      return [say(`เปิดแอป Next Breath {phone}\n\n${liffUrl()}`)];
    case "link":
      return [say(`อยากเชื่อมบัญชีอื่น?\nพิมพ์รหัสเชื่อม LINE ของบัญชีนั้นมาได้เลย {smile}`)];
    case "unlink":
      await prisma.lineLink.deleteMany({ where: { userId } });
      return [say(`ยกเลิกการเชื่อมแล้ว {ok}\nจะไม่มีการแจ้งเตือนอีก\n\nอยากเชื่อมใหม่?\nพิมพ์รหัสเชื่อม LINE มาได้เลย {smile}`)];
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
  // Show LINE's "..." while the reply is prepared.
  if (ev.type === "message" || ev.type === "postback") await loading(lineUserId).catch(() => 0);
  let action = "";
  let params = new URLSearchParams();
  if (ev.type === "postback" && ev.postback) {
    params = new URLSearchParams(ev.postback.data);
    action = params.get("a") || "";
  } else if (ev.type === "message" && ev.message?.type === "text") {
    const t = (ev.message.text || "").trim();
    const code = t.match(/^(?:(?:ผูก|เชื่อม|link)\s*(?:บัญชี)?\s*)?([a-z]{2}\s?\d{4})$/i)?.[1];
    if (code) {
      await reply(token, await tryLink(lineUserId, code.replace(/\s/g, "").toLowerCase()));
      return;
    }
    if (/^\d{4}$/.test(t)) {
      // The old 4-digit display ID no longer links.
      await reply(token, [say(`รหัสเชื่อมแบบใหม่ มีตัวอักษร 2 ตัว\nกับตัวเลข 4 ตัว เช่น ab1234 {warn}\n\n${STEPS}`, OPEN_APP)]);
      return;
    }
    action = KEYWORDS.find(([re]) => re.test(t))?.[1] || "help";
  } else return;

  const link = await prisma.lineLink.findUnique({ where: { lineUserId }, select: { userId: true } });
  if (!link) {
    await reply(token, [say(action === "app" ? `เปิดแอป Next Breath {phone}\n${liffUrl()}\n\n${HOW_TO_LINK}` : HOW_TO_LINK, OPEN_APP)]);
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
