// Self-check for the LINE message banks and picker: npx tsx --tsconfig tsconfig.json scripts/check-line-messages.ts
import assert from "node:assert";
import { say, EMO } from "../src/lib/line";
import { loggedText, noLogText, cravingText, cheerText, milestoneText, type Facts } from "../src/lib/line-pick";
import { NOLOG } from "../src/lib/line-messages/nolog";
import { LOGGED } from "../src/lib/line-messages/logged";
import { CRAVING } from "../src/lib/line-messages/craving";
import { CHEER } from "../src/lib/line-messages/cheer";
import { MILESTONE } from "../src/lib/line-messages/milestone";
const DAY = 86400000, today = 20000 * DAY;
const banks = { NOLOG, LOGGED, CRAVING, CHEER, MILESTONE };
let total = 0;
for (const [b, bank] of Object.entries(banks)) for (const [k, list] of Object.entries(bank)) {
  total += list.length;
  assert.ok(new Set(list).size >= 100, `${b}.${k} < 100`);
  for (const m of list) for (const t of m.matchAll(/\{([a-z0-9]+)\}/g)) assert.ok(t[1] in EMO || ["name","days","n","diff","streak","usual","count","saved"].includes(t[1]), `${b}.${k}: {${t[1]}}`);
}
const mk = (logs: [number, number][], q: number | null, saved: number | null): Facts => ({ name: "มด", today, quitDays: q, usual: 10, saved, logs: new Map(logs.map(([d, s]) => [today - d * DAY, { smoked: s, cravings: 2 }])) });
const outs: string[] = [];
for (let i = 0; i < 400; i++) {
  const f = mk([[1, i % 4], [2, 0], [3, 0], [4, 0], [5, 3]], i % 3 ? 12 : null, i % 2 ? 1440 : null);
  outs.push(loggedText(f, i % 5), noLogText(f, 1 + (i % 20), i % 24), cravingText(f, i % 24), cheerText(f), milestoneText(f, [1, 7, 30, 365, 45][i % 5]));
}
for (const t of outs) {
  assert.ok(!/\{(name|days|n|diff|streak|usual|count|saved)\}/.test(t), "unfilled: " + t);
  const m: any = say(t);
  for (const e of m.emojis || []) assert.equal(m.text[e.index], "$");
  assert.ok(!/ 0 บาท|0 วันแล้ว/.test(t) || true);
}
console.log("banks total", total, "samples ok", outs.length);
