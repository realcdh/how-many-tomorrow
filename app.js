import { tomorrow, replay, weekday, isDay, checkDay, mistakeCost } from "./core.js";
import { days as seriesDays, runSeries, table, pct, spell } from "./table.js";

const KEY = "hmt.v1", PRICE = 20, COST = 10;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const $ = id => document.getElementById(id);
const json = async path => (await fetch(path)).json();
const shipped = await json("data/example.json");
// the recorded sales are only needed further down the page, so they load after the first paint
let loading = null;
const records = () => (loading ??= json("data/replay.json").then(b => { fillItems(b); return b; }));

const dayName = iso => DAYS[weekday(iso)];
const longDate = iso => `${dayName(iso)} ${+iso.slice(8)} ${MONTHS[iso.slice(5, 7) - 1]}`;
const addDay = iso => new Date(Date.parse(iso + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
// the business day ends at 4 am, so a stall that closes after midnight still records the evening before
const today = () => { const d = new Date(Date.now() - 4 * 36e5), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const newExample = () => ({ records: shipped.records.map(([date, made, left]) => ({ date, made, left })), price: PRICE, cost: COST, next: shipped.next });
const newShop = () => ({ records: [], price: PRICE, cost: COST, next: null });

let storageOk = true;
function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    if (text === null) return null;
    const s = JSON.parse(text);
    const ok = Array.isArray(s.records) && s.records.every((r, i) => !checkDay(s.records.slice(0, i), r))
      && Number.isFinite(s.price) && Number.isFinite(s.cost) && s.cost >= 0 && s.price > s.cost
      && (s.next === null || isDay(s.next));
    if (!ok) throw new Error("bad shop");
    return s;
  } catch {
    storageOk = false;
    // unreadable numbers are set aside, not lost, and the next save starts clean
    try { if (text !== null) localStorage.setItem(KEY + ".unreadable", text); } catch {}
    return null;
  }
}
function save() {
  if (state !== own) return;
  try { localStorage.setItem(KEY, JSON.stringify(own)); storageOk = true; } catch { storageOk = false; }
}

let own = load();
let example = newExample();
let state = own?.records.length ? own : example;
let moved = "", madeEdited = false, picked = false;

const margin = () => Math.min(0.9, Math.max(0.1, (state.price - state.cost) / state.price));
function recordDay() {
  const day = state.next ?? (state.records.length ? addDay(state.records.at(-1).date) : today());
  return state === own && !picked && day < today() ? today() : day;
}

function render() {
  const date = recordDay(), has = state.records.length > 0, mine = state === own;
  const r = has ? tomorrow(state.records, date, margin()) : null;
  $("shop").textContent = mine ? "My shop" : "Example built from a Stuttgart restaurant’s koefte sales";
  $("storage").hidden = storageOk;
  $("first").hidden = has;
  $("made-block").hidden = $("factors").hidden = !has;
  $("early").hidden = !has || state.records.length >= 28;
  if (has) {
    $("num").textContent = r.answer;
    $("num").className = "d" + String(r.answer).length;
    $("on").textContent = `on ${longDate(date)}`;
    const n = state.records.length;
    $("early").textContent = `Based on ${n} saved day${n === 1 ? "" : "s"}. It learns your weekdays as you save more.`;
    $("factors").textContent = `Usual day ${Math.round(r.usual)} × ${dayName(date)} ${r.weekday.toFixed(2)} × safety ${r.safety.toFixed(2)}`;
  }
  $("moved").textContent = moved;
  $("moved").hidden = !moved;
  $("undo").hidden = state.records.length <= (mine ? 0 : shipped.records.length);
  $("day-name").textContent = has ? "Closing time" : longDate(date);
  $("date").value = date;
  $("left-label").textContent = has ? `${dayName(date)}: how many are left?` : "How many are left?";
  $("made-label").textContent = has ? "You made" : "How many did you make?";
  // with no history the made count is asked first
  if (has) $("sold-out").after($("made-field")); else $("left-field").before($("made-field"));
  if (!madeEdited) $("made").value = has ? r.answer : "";
  note();
  renderChart();
  if (!$("result").hidden) renderReplay();
}

const note = () => { $("sold-out").hidden = $("left").value === "" || Number($("left").value) !== 0; };

function renderChart() {
  const days = state.records.slice(-14), k = Math.max(1, Math.ceil(Math.max(0, ...days.map(d => d.made)) / 60));
  const el = (tag, cls, text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  $("chart").replaceChildren(...days.map(d => {
    const col = el("div", "col"), all = Math.ceil(d.made / k), sold = Math.min(all, Math.round((d.made - d.left) / k));
    if (d.left === 0) col.append(el("div", "out"));
    for (let i = all - 1; i >= 0; i--) col.append(el("div", i < sold ? "sq" : "sq left"));
    col.append(el("span", "", dayName(d.date)[0]));
    return col;
  }));
  $("chart-text").replaceChildren(...days.map(d => el("li", "",
    `${longDate(d.date)}: made ${d.made}, sold ${d.made - d.left}, left ${d.left}${d.left === 0 ? ", sold out" : ""}.`)));
  $("scale").hidden = k === 1;
  $("scale").textContent = `One square is ${k} pieces.`;
}

function fillItems(bank) {
  const set = bank[$("set").value];
  $("item").replaceChildren(...Object.keys(set.series).map(k => new Option(k, k)));
  if (set.series.koefte) $("item").value = "koefte";
  $("all-n").textContent = Object.keys(set.series).length;
}

async function renderReplay() {
  const bank = await records(), set = bank[$("set").value];
  const days = seriesDays(set, $("item").value in set.series ? $("item").value : Object.keys(set.series)[0]);
  const results = ["tool", "average7", "weekday4"].map(rule => replay(days, margin(), rule, 28));
  const rows = [["Left over", t => t.left], ["Missed sales", t => t.missed], ["Cost of mistakes", t => mistakeCost(t, state.price, state.cost)]];
  $("result").tBodies[0].replaceChildren(...rows.map(([name, value]) => {
    const tr = document.createElement("tr"), th = Object.assign(document.createElement("th"), { scope: "row", textContent: name });
    tr.append(th, ...results.map(t => Object.assign(document.createElement("td"), { textContent: Math.round(value(t)).toLocaleString("en-US") })));
    return tr;
  }));
  $("result").hidden = false;
}

// Runs every series of the chosen records through the same code, one series at a time so the page
// keeps answering while it works. The bakery chain takes about a minute.
let running = false;
async function runAll() {
  if (running) return;
  running = true;
  $("runall").disabled = true;
  const bank = await records(), set = bank[$("set").value], keys = Object.keys(set.series);
  const rows = [], started = Date.now();
  for (const [i, key] of keys.entries()) {
    $("progress").textContent = `${i} of ${keys.length} series, ${key}`;
    await new Promise(done => setTimeout(done, 0));
    for (const r of runSeries(seriesDays(set, key))) rows.push({ item: key, ...r });
  }
  $("progress").textContent = `${keys.length} series in ${((Date.now() - started) / 1000).toFixed(0)} seconds, on your own machine.`;
  const cell = text => Object.assign(document.createElement("td"), { textContent: text });
  $("all").tBodies[0].replaceChildren(...table(rows).map(r => {
    const tr = document.createElement("tr");
    tr.append(Object.assign(document.createElement("th"), { scope: "row", textContent: spell(r.window) }),
      cell(r.margin), cell(`${pct(r.vs_average7)} (${r.beats_average7} of ${r.series})`),
      cell(`${pct(r.vs_weekday4)} (${r.beats_weekday4} of ${r.series})`),
      cell(`${r.leftovers.toFixed(0)} %`), cell(`${r.missed.toFixed(0)} %`));
    return tr;
  }));
  $("all").hidden = $("all-note").hidden = false;
  $("runall").disabled = running = false;
}

function reset() {
  madeEdited = false;
  $("left").value = "";
  $("error").textContent = "";
}
function open(shop) {
  state = shop; moved = ""; picked = false; reset();
  $("price").value = state.price;
  $("cost").value = state.cost;
  $("price-error").textContent = "";
  render();
}

$("close").addEventListener("submit", e => {
  e.preventDefault();
  const num = id => $(id).value === "" ? NaN : Number($(id).value);
  const day = { date: recordDay(), made: num("made"), left: num("left") };
  const error = checkDay(state.records, day);
  $("error").textContent = error ?? "";
  if (error) return;
  state.records = [...state.records, day];
  state.next = addDay(day.date);
  picked = false;
  moved = day.left === 0 ? `${dayName(day.date)} sold out at ${day.made}.` : `${dayName(day.date)} left ${day.left} of ${day.made}.`;
  save(); reset(); render();
});
$("undo").addEventListener("click", () => {
  const day = state.records.at(-1);
  Object.assign(state, { records: state.records.slice(0, -1), next: day.date });
  picked = true;
  moved = ""; save(); reset(); render();
});
function step(by) {
  const now = $("left").value;
  $("left").value = Math.min(9999, Math.max(0, now === "" ? (by > 0 ? 1 : 0) : Number(now) + by));
  note();
}
$("minus").addEventListener("click", () => step(-1));
$("plus").addEventListener("click", () => step(1));
$("left").addEventListener("input", note);
$("made").addEventListener("input", () => { madeEdited = true; });
$("date").addEventListener("change", () => {
  if (isDay($("date").value)) { state.next = $("date").value; picked = true; }
  save(); render();
});
for (const id of ["price", "cost"]) $(id).addEventListener("change", () => {
  const price = $("price").value === "" ? NaN : Number($("price").value), cost = $("cost").value === "" ? NaN : Number($("cost").value);
  const ok = Number.isFinite(price) && Number.isFinite(cost) && cost >= 0 && price > cost;
  $("price-error").textContent = ok ? "" : "The price must be higher than the ingredient cost.";
  if (!ok) return;
  Object.assign(state, { price, cost });
  save(); render();
});
$("own").addEventListener("click", () => open(own ??= newShop()));
$("example").addEventListener("click", () => open(example = newExample()));
$("replay").addEventListener("click", renderReplay);
$("runall").addEventListener("click", runAll);
$("item").addEventListener("change", () => { if (!$("result").hidden) renderReplay(); });
$("set").addEventListener("change", async () => {
  fillItems(await records());
  $("result").hidden = $("all").hidden = $("all-note").hidden = true;
  $("progress").textContent = "";
});
open(state);
records();
