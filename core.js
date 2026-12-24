export const HALF_LIFE = 7, SHRINK = 2, SOLD_OUT = 1.35, WINDOW = 56, SAFETY_DAYS = 28;
export const PRIOR = [0.8, 0.9, 1, 1.1, 1.2];
export const weekday = iso => (new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7;      // Monday 0
export const roundHalfUp = x => Math.floor(x + 0.5);
export function quantile(xs, p) {
  const a = [...xs].sort((x, y) => x - y), i = (a.length - 1) * p, k = Math.floor(i);
  return k + 1 < a.length ? a[k] + (a[k + 1] - a[k]) * (i - k) : a[k];
}
// records: [{date, made, left}] oldest first, open days only. margin = (price - cost) / price
export function tomorrow(records, nextDate, margin) {
  const r = records.slice(-WINDOW), n = r.length;
  const d = r.map(x => weekday(x.date));
  const want = r.map(x => (x.made - x.left) * (x.left === 0 ? SOLD_OUT : 1));
  const factor = Array(7).fill(1);
  let around = [];
  for (let pass = 0; pass < 2; pass++) {
    const flat = want.map((u, i) => u / factor[d[i]]);
    around = flat.map((_, i) => { const w = flat.slice(Math.max(0, i - 7), i + 8); return Math.max(w.reduce((a, b) => a + b, 0) / w.length, 1e-9); });
    for (let j = 0; j < 7; j++) {
      const q = want.map((u, i) => u / around[i]).filter((_, i) => d[i] === j);
      factor[j] = (q.reduce((a, b) => a + b, 0) + SHRINK) / (q.length + SHRINK);
    }
  }
  let top = 0, bottom = 0;
  want.forEach((u, i) => { const w = 0.5 ** ((n - 1 - i) / HALF_LIFE); top += w * u / factor[d[i]]; bottom += w; });
  const usual = top / bottom;
  const misses = want.map((u, i) => u / factor[d[i]] / around[i]).slice(-SAFETY_DAYS);
  const safety = quantile([...misses, ...PRIOR], margin), day = factor[weekday(nextDate)];
  return { usual, weekday: day, safety, answer: Math.min(Math.max(roundHalfUp(usual * day * safety), 1), 9999) };
}
export function average7(records) {
  const s = records.slice(-7).map(x => x.made - x.left), last = records.at(-1);
  return Math.max(roundHalfUp(s.reduce((a, b) => a + b, 0) / s.length * (last.left === 0 ? 1.2 : 1)), 1);
}
// the same weekday, last four times it was open
export function weekday4(records, nextDate) {
  const w = records.filter(x => weekday(x.date) === weekday(nextDate)).slice(-4);
  if (!w.length) return average7(records);
  return Math.max(roundHalfUp(w.reduce((a, x) => a + x.made - x.left, 0) / w.length * (w.at(-1).left === 0 ? 1.2 : 1)), 1);
}
// days: [{date, demand}] with demand > 0
export function replay(days, margin, rule, from = 28, to = Infinity) {
  const f = days.slice(0, 7).map(x => x.demand).sort((a, b) => a - b), log = [];
  let made = Math.max(roundHalfUp(quantile(f, 0.5)), 1);
  const t = { made: 0, sold: 0, left: 0, missed: 0, soldOutDays: 0 };
  days.forEach((x, i) => {
    const sold = Math.min(x.demand, made);
    if (i >= from && i < to) { t.made += made; t.sold += sold; t.left += made - sold; t.missed += x.demand - sold; t.soldOutDays += x.demand >= made; }
    log.push({ date: x.date, made, left: made - sold, missed: x.demand - sold });
    if (days[i + 1]) made = rule === "average7" ? average7(log) : rule === "weekday4" ? weekday4(log, days[i + 1].date) : tomorrow(log, days[i + 1].date, margin).answer;
  });
  return { ...t, log };
}
export const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z"));
const whole = (x, lo) => Number.isInteger(x) && x >= lo && x <= 9999;
export function checkDay(records, day) {
  if (!whole(day.made, 1)) return "Enter how many you made, 1 to 9999.";
  if (!whole(day.left, 0)) return "Enter how many are left. Type 0 if you sold out.";
  if (day.left > day.made) return "More left than you made. Check both numbers.";
  if (!isDay(day.date) || (records.length && day.date <= records.at(-1).date)) return "This day is already saved. Pick a later date.";
  return null;
}
export const mistakeCost = (t, price, cost) => t.left * cost + t.missed * (price - cost);
