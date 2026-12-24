import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tomorrow, weekday4, replay, checkDay, isDay, mistakeCost } from "../core.js";

const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const E = read("expected.json"), yaz = read("../data/yaz.json"), shipped = read("../data/example.json");
const rec = rows => rows.map(([date, made, left]) => ({ date, made, left }));
const days = item => yaz.dates.map((date, i) => ({ date, demand: yaz.items[item][i] })).filter(d => d.demand > 0);

for (const [i, c] of [...E.cases, E.example].entries()) test(`expected.json case ${i + 1}`, () => {
  const r = tomorrow(rec(c.records), c.next, c.margin);
  assert.equal(r.answer, c.answer);
  for (const k of ["usual", "weekday", "safety"]) assert.ok(Math.abs(r[k] - c[k]) <= 1e-5, `${k} ${r[k]} != ${c[k]}`);
});
for (const [key, want] of Object.entries(E.replay)) test(`replay ${key}`, () => {
  const [item, margin, rule, period] = key.split("|");
  const t = replay(days(item), +margin, rule, ...(period === "after" ? [28] : [2, 28]));
  for (const k in want) assert.equal(t[k], want[k], k);
});

// spec section 7 table
const one = left => rec([["2026-11-02", 40, left]]);
const month = rec(Array.from({ length: 28 }, (_, i) => [new Date(Date.UTC(2026, 10, 2 + i)).toISOString().slice(0, 10), 40, i % 7 >= 5 ? 0 : 10]));
const five = rec([2, 3, 4, 5, 6].map(d => [`2026-11-0${d}`, 20, 20]));
const ex = rec(shipped.records);
const then = left => [...ex, { date: "2015-11-08", made: 26, left }];
const table = [
  ["one day sold out, 0.3", one(0), "2026-11-03", 0.3, 51],
  ["one day 5 left, 0.3", one(5), "2026-11-03", 0.3, 33],
  ["one day sold out, 0.5", one(0), "2026-11-03", 0.5, 54],
  ["28 days, Monday 0.3", month, "2026-11-30", 0.3, 30],
  ["28 days, Saturday 0.3", month, "2026-12-05", 0.3, 45],
  ["28 days, Saturday 0.7", month, "2026-12-05", 0.7, 50],
  ["all left", five, "2026-11-07", 0.5, 1],
  ["all left, 0.3", five, "2026-11-07", 0.3, 1],
  ["example 0.3", ex, "2015-11-08", 0.3, 23],
  ["example 0.5", ex, "2015-11-08", 0.5, 26],
  ["example 0.7", ex, "2015-11-08", 0.7, 31],
  ["example then sold out", then(0), "2015-11-09", 0.5, 32],
  ["example then 9 left", then(9), "2015-11-09", 0.5, 30],
];
for (const [name, records, next, margin, answer] of table) test(`spec: ${name}`, () => assert.equal(tomorrow(records, next, margin).answer, answer));

test("spec: koefte replay table and costs", () => {
  const [a, b] = ["tool", "average7"].map(r => replay(days("koefte"), 0.5, r, 28));
  assert.deepEqual([a.left, a.missed, mistakeCost(a, 20, 10), b.left, b.missed, mistakeCost(b, 20, 10)], [2390, 1917, 43070, 1543, 3550, 50930]);
  const [c, d] = ["tool", "average7"].map(r => replay(days("koefte"), 0.3, r, 28));
  assert.deepEqual([c.left, c.missed, mistakeCost(c, 10, 7), d.left, d.missed, mistakeCost(d, 10, 7)], [1235, 3266, 18443, 1543, 3550, 21451]);
});

test("weekday4: same-weekday mean, +20% after a sell-out, 7-day average when that weekday is new", () => {
  assert.equal(weekday4(month, "2026-11-30"), 30);
  assert.equal(weekday4(month, "2026-12-05"), 48);
  assert.equal(weekday4(one(5), "2026-11-03"), 35);
  const t = replay(days("koefte"), 0.5, "weekday4", 28);
  assert.deepEqual([t.left, t.missed, mistakeCost(t, 20, 10), mistakeCost(t, 10, 7)], [1566, 3104, 46700, 20274]);
});

test("answer never passes the 9999 the form accepts", () => assert.equal(tomorrow(rec([["2026-11-02", 9999, 0]]), "2026-11-03", 0.5).answer, 9999));
test("isDay", () => assert.deepEqual(["2026-11-02", "abc", "20261-01-01", "2026-13-01", null, undefined].map(isDay), [true, false, false, false, false, false]));

const last = rec([["2026-11-02", 40, 5]]);
for (const [name, day, message] of [
  ["made", { date: "2026-11-03", made: 0, left: 0 }, "Enter how many you made, 1 to 9999."],
  ["left", { date: "2026-11-03", made: 10, left: 1.5 }, "Enter how many are left. Type 0 if you sold out."],
  ["more left than made", { date: "2026-11-03", made: 10, left: 11 }, "More left than you made. Check both numbers."],
  ["date", { date: "2026-11-02", made: 10, left: 1 }, "This day is already saved. Pick a later date."],
  ["valid", { date: "2026-11-03", made: 10, left: 0 }, null],
]) test(`checkDay ${name}`, () => assert.equal(checkDay(last, day), message));
