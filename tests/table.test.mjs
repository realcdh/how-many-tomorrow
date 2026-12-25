// Every row the write-up reports, re-derived from the shipped sales records by the shipped code.
// The bakery chain takes about a minute, so this file runs longer than the unit tests.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { runSet, table, line } from "../table.js";

const bank = JSON.parse(fs.readFileSync(new URL("../data/replay.json", import.meta.url)));

const WRITE_UP = {
  yaz: [
    "from day 29, margin 0.3: vs 7-day -13.1 % (7/7 series), vs same weekday -7.2 % (7/7), leftovers 85, missed sales 84",
    "from day 29, margin 0.5: vs 7-day -16.3 % (7/7 series), vs same weekday -5.1 % (6/7), leftovers 164, missed sales 50",
    "days 3 to 28, margin 0.3: vs 7-day -5.1 % (5/7 series), vs same weekday -3.0 % (4/7), leftovers 84, missed sales 113",
    "days 3 to 28, margin 0.5: vs 7-day -7.2 % (5/7 series), vs same weekday +3.0 % (1/7), leftovers 140, missed sales 68",
  ],
  frn: [
    "from day 29, margin 0.3: vs 7-day +0.3 % (6/13 series), vs same weekday -4.5 % (10/13), leftovers 103, missed sales 99",
    "from day 29, margin 0.5: vs 7-day -9.6 % (12/13 series), vs same weekday -12.8 % (13/13), leftovers 228, missed sales 72",
    "days 3 to 28, margin 0.3: vs 7-day +1.1 % (5/13 series), vs same weekday -4.2 % (11/13), leftovers 93, missed sales 105",
    "days 3 to 28, margin 0.5: vs 7-day -1.7 % (8/13 series), vs same weekday -7.1 % (11/13), leftovers 155, missed sales 84",
  ],
  chain: [
    "from day 29, margin 0.3: vs 7-day -20.5 % (102/102 series), vs same weekday -10.2 % (92/102), leftovers 64, missed sales 78",
    "from day 29, margin 0.5: vs 7-day -18.2 % (98/102 series), vs same weekday -2.1 % (76/102), leftovers 122, missed sales 47",
    "days 3 to 28, margin 0.3: vs 7-day -9.5 % (86/102 series), vs same weekday -7.4 % (73/102), leftovers 74, missed sales 106",
    "days 3 to 28, margin 0.5: vs 7-day -6.1 % (69/102 series), vs same weekday -3.5 % (59/102), leftovers 127, missed sales 68",
  ],
};

for (const [key, want] of Object.entries(WRITE_UP))
  test(`write-up rows: ${key}`, () => assert.deepEqual(table(runSet(bank[key])).map(line), want));

test("every series has open days and a date for each of them", () => {
  for (const set of Object.values(bank))
    for (const [key, s] of Object.entries(set.series)) {
      assert.ok(s.y.length > 60, `${key} has ${s.y.length} days`);
      assert.equal(s.y.length, (s.i ?? s.y).length);
      assert.ok((s.i ?? [0]).at(-1) < set.dates.length);
    }
});
