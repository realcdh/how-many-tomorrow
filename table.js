// Aggregates many replays into the comparison table. The page and the command-line run share this file.
import { replay, quantile } from "./core.js";

export const RULES = ["tomorrow", "average7", "weekday4"];
export const MARGINS = [0.3, 0.5];
export const WINDOWS = [["after", 28, Infinity], ["first", 2, 28]];

// one sales series of data/replay.json, as the open days with sales
export const days = (set, key) => {
  const s = set.series[key], idx = s.i || s.y.map((_, i) => i);
  return idx.map((j, k) => ({ date: set.dates[j], demand: s.y[k] })).filter(d => d.demand > 0);
};

// totals of one stretch of days, read off the day-by-day log
const totals = (log, from, to) => {
  const t = { made: 0, sold: 0, left: 0, missed: 0, soldOutDays: 0 };
  for (const x of log.slice(from, to === Infinity ? undefined : to)) {
    t.made += x.made; t.sold += x.made - x.left; t.left += x.left; t.missed += x.missed; t.soldOutDays += x.left === 0 ? 1 : 0;
  }
  return t;
};

// Only `tomorrow` reads the margin, so one series needs four runs, not twelve.
export function runSeries(d) {
  const out = [];
  for (const rule of RULES)
    for (const margin of (rule === "tomorrow" ? MARGINS : [MARGINS[0]])) {
      const { log } = replay(d, margin, rule, 0, 0);
      for (const [w, from, to] of WINDOWS) {
        const t = totals(log, from, to);
        for (const m of (rule === "tomorrow" ? [margin] : MARGINS)) out.push({ rule, margin: m, window: w, n: d.length, ...t });
      }
    }
  return out;
}

export function runSet(set, keys = Object.keys(set.series), tick = null) {
  const out = [];
  for (const key of keys) {
    for (const r of runSeries(days(set, key))) out.push({ item: key, ...r });
    if (tick) tick(key);
  }
  return out;
}

// cost of mistakes with the price set to 1: a leftover costs (1 - margin), a missed sale costs the margin
export const cost = r => (1 - r.margin) * r.left + r.margin * r.missed;
const pick = (rows, rule, margin, w) => rows.filter(r => r.rule === rule && r.margin === margin && r.window === w);

export function table(rows) {
  const out = [];
  for (const [w] of WINDOWS)
    for (const margin of MARGINS) {
      const ours = pick(rows, "tomorrow", margin, w);
      const row = { window: w, margin, series: ours.length };
      for (const rule of ["average7", "weekday4"]) {
        const other = pick(rows, rule, margin, w);
        const rel = ours.map((o, i) => cost(o) / cost(other[i]) - 1);
        row["vs_" + rule] = quantile(rel, 0.5);
        row["beats_" + rule] = rel.filter(x => x < 0).length;
      }
      const base = pick(rows, "average7", margin, w);
      row.leftovers = 100 * ours.reduce((a, r) => a + r.left, 0) / base.reduce((a, r) => a + r.left, 0);
      row.missed = 100 * ours.reduce((a, r) => a + r.missed, 0) / base.reduce((a, r) => a + r.missed, 0);
      out.push(row);
    }
  return out;
}

export const pct = x => (x >= 0 ? "+" : "") + (100 * x).toFixed(1) + " %";
export const spell = w => (w === "after" ? "from day 29" : "days 3 to 28");

export const line = r => `${spell(r.window)}, margin ${r.margin}: `
  + `vs 7-day ${pct(r.vs_average7)} (${r.beats_average7}/${r.series} series), `
  + `vs same weekday ${pct(r.vs_weekday4)} (${r.beats_weekday4}/${r.series}), `
  + `leftovers ${r.leftovers.toFixed(0)}, missed sales ${r.missed.toFixed(0)}`;
