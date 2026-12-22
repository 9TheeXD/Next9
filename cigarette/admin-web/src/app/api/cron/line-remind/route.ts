import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rejectUnlessCron } from "@/lib/cron";
import { bkkDay, bkkNow, DAY, MILESTONES, push, say, summaryOf } from "@/lib/line";
import { cheerText, cravingText, factsOf, milestoneText, noLogText, type Facts } from "@/lib/line-pick";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Cron-job.org calls this every 15 minutes: a reminder is "due" in the 20 minutes after its time. One set
// for the last minutes of the day goes out at 23:45, the last call of that day.
const WINDOW_MIN = 20;
const LAST_CALL = 23 * 60 + 45;
const due = (hour: number, minute: number, now: { hour: number; minute: number }) => {
  const d = now.hour * 60 + now.minute - Math.min(hour * 60 + minute, LAST_CALL);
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
      const msgs: ReturnType<typeof say>[] = [];
      const patch: Record<string, unknown> = {};
      let facts: Facts | null | undefined;
      const f = async () => (facts === undefined ? (facts = await factsOf(l.userId)) : facts);

      if (l.remindNoLog && due(l.remindHour, l.remindMinute, now) && !sentToday(l.lastNoLogAt)) {
        const s = await summaryOf(l.userId);
        const since = s?.daysSinceLog ?? Math.floor((now.day - bkkDay(l.user.createdAt)) / DAY);
        const ff = s && !s.loggedToday && since >= l.noLogDays && since <= 30 ? await f() : null;
        if (ff) {
          msgs.push(say(noLogText(ff, since, now.hour), [{ label: "บันทึกวันนี้", data: "a=log" }]));
          patch.lastNoLogAt = new Date();
        }
      }
      if (l.remindCraving && due(l.cravingHour, 0, now) && !sentToday(l.lastCravingAt) && (await f())) {
        msgs.push(say(cravingText((await f())!, now.hour), [{ label: "อยากสูบ ช่วยหน่อย", data: "a=craving" }]));
        patch.lastCravingAt = new Date();
      }
      if (l.remindQuote && due(l.quoteHour, 0, now) && !sentToday(l.lastQuoteAt) && (await f())) {
        msgs.push(say(cheerText((await f())!)));
        patch.lastQuoteAt = new Date();
      }
      if (l.remindMilestone && l.user.quitDate) {
        const days = Math.floor((now.day - bkkDay(l.user.quitDate)) / DAY);
        const hit = MILESTONES.filter((m) => m <= days && m > l.lastMilestoneDay).pop();
        if (hit && now.hour >= 9 && (await f())) {
          msgs.push(say(milestoneText((await f())!, hit)));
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
