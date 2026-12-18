import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rejectUnlessCron } from "@/lib/cron";
import { APP_URL, bkkDay, bkkNow, DAY, MILESTONES, push, summaryOf, text, tipOf } from "@/lib/line";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const QUOTES = [
  "ทุกวันที่ไม่สูบ คือชัยชนะของคุณ",
  "ร่างกายกำลังฟื้นตัวทุกชั่วโมง ไปต่อด้วยกันนะ",
  "ความอยากมาแล้วก็ไป แต่ความภูมิใจอยู่กับคุณ",
  "ก้าวเล็กๆ วันนี้ ทำให้ลมหายใจพรุ่งนี้ดีขึ้น",
  "คุณเก่งกว่าที่คิด และไกลกว่าวันแรกมากแล้ว",
];

// Cron-job.org calls this every 5 minutes: a reminder is "due" in the 10 minutes after its time.
const WINDOW_MIN = 10;
const due = (hour: number, minute: number, now: { hour: number; minute: number }) => {
  const d = now.hour * 60 + now.minute - (hour * 60 + minute);
  return d >= 0 && d < WINDOW_MIN;
};
const quiet = (start: number, end: number, hour: number) => (start === end ? false : start < end ? hour >= start && hour < end : hour >= start || hour < end);

/** GET /api/cron/line-remind — pushes the reminders each user switched on, at the time they chose (Bangkok time). */
export async function GET(request: NextRequest) {
  const denied = rejectUnlessCron(request);
  if (denied) return denied;
  try {
    const now = bkkNow();
    const links = await prisma.lineLink.findMany({ where: { enabled: true, user: { isDeleted: false } }, include: { user: { select: { createdAt: true, quitDate: true } } } });
    let sent = 0;
    for (const l of links) {
      if (quiet(l.quietStartHour, l.quietEndHour, now.hour)) continue;
      const sentToday = (d: Date | null) => !!d && bkkDay(d) === now.day;
      const msgs: ReturnType<typeof text>[] = [];
      const patch: Record<string, unknown> = {};

      if (l.remindNoLog && due(l.remindHour, l.remindMinute, now) && !sentToday(l.lastNoLogAt)) {
        const s = await summaryOf(l.userId);
        const since = s?.daysSinceLog ?? Math.floor((now.day - bkkDay(l.user.createdAt)) / DAY);
        if (s && !s.loggedToday && since >= l.noLogDays && since <= 30) {
          msgs.push(text(`${since} วันแล้วที่ยังไม่ได้บันทึก คิดถึงนะ 🌿\nใช้เวลาแค่ 10 วินาที บอกเราหน่อยว่าวันนี้เป็นยังไง\n${APP_URL}`));
          patch.lastNoLogAt = new Date();
        }
      }
      if (l.remindCraving && due(l.cravingHour, 0, now) && !sentToday(l.lastCravingAt)) {
        msgs.push(text(`ช่วงนี้อาจเริ่มอยากสูบ ลองทำอย่างนี้ก่อน\n${tipOf(now.day)}`));
        patch.lastCravingAt = new Date();
      }
      if (l.remindQuote && due(l.quoteHour, 0, now) && !sentToday(l.lastQuoteAt)) {
        msgs.push(text(QUOTES[Math.floor(now.day / DAY) % QUOTES.length]));
        patch.lastQuoteAt = new Date();
      }
      if (l.remindMilestone && l.user.quitDate) {
        const days = Math.floor((now.day - bkkDay(l.user.quitDate)) / DAY);
        const hit = MILESTONES.filter((m) => m <= days && m > l.lastMilestoneDay).pop();
        if (hit && now.hour >= 9) {
          msgs.push(text(`🎉 ครบ ${hit} วันที่คุณไม่สูบแล้ว ภูมิใจในตัวเองได้เลย!`));
          patch.lastMilestoneDay = hit;
        }
      }
      if (!msgs.length) continue;
      const status = await push(l.lineUserId, msgs);
      if (status === 200) {
        sent++;
        await prisma.lineLink.update({ where: { userId: l.userId }, data: patch });
      } else if (status === 403) {
        // The user blocked the OA: stop trying until they re-link.
        await prisma.lineLink.update({ where: { userId: l.userId }, data: { enabled: false } });
      }
    }
    return NextResponse.json({ success: true, checked: links.length, sent });
  } catch (e: any) {
    console.error("line-remind error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
