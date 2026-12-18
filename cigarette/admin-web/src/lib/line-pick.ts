// Picks a prewritten LINE message that fits the user's real data right now (the bot is not an AI).
// Message banks live in ./line-messages, at least 100 per context so users rarely see a repeat.
import { prisma } from "@/lib/prisma";
import { bkkDay, bkkNow, DAY } from "@/lib/line";
import { NOLOG } from "@/lib/line-messages/nolog";
import { LOGGED } from "@/lib/line-messages/logged";
import { CRAVING } from "@/lib/line-messages/craving";
import { CHEER } from "@/lib/line-messages/cheer";
import { MILESTONE } from "@/lib/line-messages/milestone";

export type Vars = Partial<Record<"name" | "days" | "n" | "diff" | "streak" | "usual" | "count" | "saved", string | number>>;

const any = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** One random message of a context (falls back to the first context of the bank), placeholders filled. */
export function fill(bank: Record<string, string[]>, ctx: string, vars: Vars): string {
  const list = bank[ctx]?.length ? bank[ctx] : Object.values(bank)[0];
  // Skip messages that need a value this user doesn't have (e.g. money saved without a pack price).
  const ok = list.filter((m) => !/\{(name|days|n|diff|streak|usual|count|saved)\}/.test(m) || [...m.matchAll(/\{(name|days|n|diff|streak|usual|count|saved)\}/g)].every((x) => vars[x[1] as keyof Vars] !== undefined && vars[x[1] as keyof Vars] !== ""));
  return any(ok.length ? ok : list).replace(/\{(name|days|n|diff|streak|usual|count|saved)\}/g, (_, k: keyof Vars) => String(vars[k] ?? ""));
}

/** What the contexts are chosen from. Days are Bangkok calendar days. */
export interface Facts {
  name: string;
  today: number;
  quitDays: number | null;
  usual: number | null;
  saved: number | null;
  logs: Map<number, { smoked: number; cravings: number }>; // by Bangkok day, last 60 days
}

export async function factsOf(userId: string): Promise<Facts | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { displayName: true, quitDate: true, cigarettesPerDay: true, pricePerPack: true, cigarettesPerPack: true },
  });
  if (!user) return null;
  const today = bkkNow().day;
  const rows = await prisma.dailyLog.findMany({
    where: { userId, logDate: { gte: new Date(today - 60 * DAY) } },
    select: { logDate: true, cigarettesSmoked: true, cravingCount: true },
  });
  const logs = new Map(rows.map((r) => [bkkDay(r.logDate), { smoked: r.cigarettesSmoked, cravings: r.cravingCount }]));
  const quitDays = user.quitDate ? Math.max(0, Math.floor((today - bkkDay(user.quitDate)) / DAY)) : null;
  const unit = user.pricePerPack && user.cigarettesPerPack ? user.pricePerPack / user.cigarettesPerPack : 0;
  return {
    name: user.displayName,
    today,
    quitDays,
    usual: user.cigarettesPerDay || null,
    saved: quitDays !== null && user.cigarettesPerDay && unit ? Math.round(quitDays * user.cigarettesPerDay * unit) : null,
    logs,
  };
}

/** Smoke-free logged days in a row, ending the day before `from` (or on it, with `inclusive`). */
function zeroStreak(f: Facts, from: number, inclusive = false) {
  let n = 0;
  for (let d = inclusive ? from : from - DAY; f.logs.get(d)?.smoked === 0; d -= DAY) n++;
  return n;
}
const baht = (n: number | null) => (n ?? 0).toLocaleString("th-TH");
const base = (f: Facts): Vars => ({ name: f.name, days: f.quitDays || "", saved: f.saved ? baht(f.saved) : "", usual: f.usual ?? "" });

/** Reply after the user logs `n` cigarettes for today. */
export function loggedText(f: Facts, n: number): string {
  const y = f.logs.get(f.today - DAY)?.smoked;
  const vars: Vars = { ...base(f), n, diff: y === undefined ? "" : Math.abs(n - y) };
  let ctx: string;
  if (n === 0) {
    const streak = zeroStreak(f, f.today, true);
    const zerosBefore = [...f.logs].some(([d, l]) => d !== f.today && l.smoked === 0);
    ctx = !zerosBefore ? "zero_first" : streak >= 2 ? "zero_streak" : "zero";
    vars.streak = streak;
  } else if (zeroStreak(f, f.today) >= 3) ctx = "slip";
  else if (y !== undefined) {
    if (n < y) ctx = y - n >= 3 || n <= y / 2 ? "down_big" : "down";
    else if (n === y) ctx = "same";
    else ctx = n - y >= 3 || n >= 2 * y ? "up_big" : "up";
  } else ctx = f.usual && n < f.usual ? "below_usual" : "plain";
  return fill(LOGGED, ctx, vars);
}

/** Reminder for a user who has not logged for `days` days. */
export function noLogText(f: Facts, days: number, hour: number): string {
  const lastLogged = [...f.logs.keys()].sort((a, b) => b - a)[0];
  const trendGood = lastLogged !== undefined && (f.logs.get(lastLogged)!.smoked === 0 || (f.usual !== null && f.logs.get(lastLogged)!.smoked < f.usual));
  let ctx: string;
  if (lastLogged !== undefined && zeroStreak(f, lastLogged, true) >= 3) ctx = "streak_break";
  else if (days >= 15) ctx = any(["d15_30", "comeback"]);
  else if (days >= 8) ctx = "d8_14";
  else if (days >= 4) ctx = "d4_7";
  else if (days >= 2) ctx = "d2_3";
  else ctx = trendGood ? "d1_good" : "d1";
  // Short gaps: sometimes speak to the time of day instead.
  if (days <= 3 && Math.random() < 0.3) ctx = hour < 12 ? "morning" : hour >= 17 ? "evening" : ctx;
  return fill(NOLOG, ctx, { ...base(f), days });
}

/** Help for a craving right now (the user tapped "อยากสูบ", or the daily craving-time push). */
export function cravingText(f: Facts, hour: number): string {
  const today = f.logs.get(f.today);
  const count = today?.cravings ?? 0;
  const byHour = hour >= 5 && hour < 11 ? "morning" : hour < 14 && hour >= 11 ? "noon" : hour >= 14 && hour < 17 ? "afternoon" : hour >= 17 && hour < 21 ? "evening" : "night";
  const options: string[] = [byHour, byHour, "general"];
  if (today && today.smoked > 0) options.push("after_slip", "after_slip");
  if (count >= 3) options.push("many_today", "many_today", "many_today");
  if (f.quitDays !== null && f.quitDays <= 7) options.push("early", "early");
  if (f.quitDays !== null && f.quitDays > 30) options.push("long", "long");
  return fill(CRAVING, any(options), { ...base(f), count });
}

/** Daily encouragement and the "กำลังใจ" button. */
export function cheerText(f: Facts): string {
  const q = f.quitDays;
  const stage = q === null ? null : q <= 3 ? "stage_0_3" : q <= 7 ? "stage_4_7" : q <= 30 ? "stage_8_30" : q <= 90 ? "stage_31_90" : "stage_90p";
  const recent = [1, 2, 3].map((k) => f.logs.get(f.today - k * DAY)?.smoked).filter((v): v is number => v !== undefined);
  const before = [4, 5, 6, 7].map((k) => f.logs.get(f.today - k * DAY)?.smoked).filter((v): v is number => v !== undefined);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const options: string[] = stage ? [stage, stage, stage] : ["steady"];
  if (recent.length && before.length && avg(recent) > avg(before)) options.push("struggling", "struggling", "struggling");
  else if (recent.length && avg(recent) <= 1) options.push("steady", "steady");
  const weekday = new Date(f.today).getUTCDay();
  if (weekday === 1) options.push("monday", "monday");
  if (weekday === 0 || weekday === 6) options.push("weekend", "weekend");
  if (f.saved && f.saved > 0) options.push("money");
  return fill(CHEER, any(options), base(f));
}

/** Celebration for reaching `days` days since the quit date. */
export function milestoneText(f: Facts, days: number): string {
  const ctx = MILESTONE[`d${days}`] && Math.random() > 0.25 ? `d${days}` : "generic";
  return fill(MILESTONE, ctx, { ...base(f), days });
}
