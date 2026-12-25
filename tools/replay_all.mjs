// Runs the page's own code over every sales series in data/replay.json and prints the comparison
// table of the write-up. Usage: node tools/replay_all.mjs [--set chain] [--csv out.csv]
import fs from "node:fs";
import { runSet, table, line } from "../table.js";

const data = JSON.parse(fs.readFileSync(new URL("../data/replay.json", import.meta.url)));
const arg = f => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
const only = arg("--set"), csv = arg("--csv"), all = [];

for (const [sk, set] of Object.entries(data)) {
  if (only && sk !== only) continue;
  const t0 = Date.now(), rows = runSet(set);
  for (const r of rows) all.push({ src: sk, ...r });
  console.log(`${sk}: ${Object.keys(set.series).length} series, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const r of table(rows)) console.log("  " + line(r));
}
if (csv) {
  const head = "src,item,rule,margin,window,n,made,sold,left,missed,soldOutDays";
  const body = all.map(r => [r.src, r.item, r.rule, r.margin, r.window, r.n, r.made, r.sold, r.left.toFixed(6), r.missed.toFixed(6), r.soldOutDays].join(","));
  fs.writeFileSync(csv, [head, ...body, ""].join("\n"));
  console.log("wrote " + csv);
}
