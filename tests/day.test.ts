import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { answersAt, CHECKS, cutShort, END, headlines, heardAt, moneyAt, phase, playback, priceAt, STEPS, tell } from "../lib/day.ts";
import { clock, clockAt, date, longDate, minuteOf, pct, pctSigned, rs, rsRound, rsShort, rsSigned, sentence } from "../lib/format.ts";
import type { Day, Rehearsal, Story } from "../lib/types.ts";

const r: Rehearsal = JSON.parse(fs.readFileSync(new URL("../data/rehearsal.json", import.meta.url), "utf8"));
const plain = (x: string) => x.replaceAll("\u2060", "").replaceAll("\u00a0", " ");
const say = (day: Day, n: number, live?: Parameters<typeof tell>[2]) => { const t = tell(day, n, live); return plain([t.title, ...t.text].join(" | ")); };

test("numbers, times and dates", () => {
  assert.equal(plain(rs(500354)), "₹5,00,354");
  assert.equal(plain(rs(-354)), "−₹354");
  assert.equal(plain(rs(-0.4)), "₹0");
  assert.equal(plain(rsSigned(1200)), "+₹1,200");
  assert.deepEqual([755146, 6595672, 99999, 4.2e12, 99.97e5].map((x) => plain(rsShort(x))), ["₹7.6 lakh", "₹66.0 lakh", "₹99,999", "₹420000 crore", "₹1.0 crore"]);
  assert.deepEqual([pct(0.0899, 1), pct(-0.2376), pct(-0.001), pctSigned(0.0899, 1), pctSigned(-0.05), pctSigned(0), pct(4.5758)].map(plain), ["9.0%", "−24%", "0%", "+9.0%", "−5%", "0%", "458%"]);
  assert.deepEqual(["09:16", "12:05", "14:03", "00:30"].map((x) => plain(clock(x))), ["9:16 am", "12:05 pm", "2:03 pm", "12:30 am"]);
  assert.deepEqual([clockAt(0), clockAt(105), clockAt(355)].map(plain), ["9:15 am", "11:00 am", "3:10 pm"]);
  assert.deepEqual([25e5, -5e7, 5e4, 0].map((x) => plain(rsRound(x))), ["₹25 lakh", "−₹5 crore", "₹50,000", "₹0"]);
  assert.deepEqual(["About zero", "It lost.", "", "-5.6% (range -₹9 to 2022-2026)"].map((x) => plain(sentence(x))), ["About zero.", "It lost.", "", "−5.6% (range −₹9 to 2022-2026)."]);
  assert.equal(minuteOf("14:00"), 285);
  assert.equal(plain(date("2026-12-21")), "21 Dec 2026");
  assert.equal(plain(longDate("2026-12-21")), "Monday 21 December");
});

test("the rehearsal day reads right at every kind of moment", () => {
  const d = r.day;
  assert.match(say(d, 60), /^Watching\. First check at 11:00 am \| The SENSEX is 0\.52% below its open\. That is outside its usual range/);
  assert.match(say(d, 120), /^Watching\. Next check at 11:30 am/);
  assert.match(say(d, 150), /^The firm stayed out of this one \| The firm was not running .* \| The accounts that trade without AI bought the put anyway\.$/);
  assert.match(say(d, 270), /^Watching\. Next check at 2:00 pm/);
  assert.match(say(d, 285), /^The AI seats are deciding \| At 2:00 pm the SENSEX was below its usual range\. The rule wants to buy a put.*Any approver can stop it\. One lot is too small to shrink\.$/);
  assert.match(say(d, 287), /^Buying a put \| The AI seats approved 1 lot/);
  assert.match(say(d, 300), /^Holding a put since 2:03 pm \| The firm paid ₹13,632\. \| It sells when/); // the public practice run holds no option prices
  assert.equal(
    say(d, END),
    "The firm lost ₹354 on Monday 21 December | The firm took 1 of the 2 signals. About the one at 11:30 am: The firm was not running when the signal came, so its AI seats could not decide. | The same rules without AI lost ₹1,848, and the 30% book lost ₹31,016.",
  );
  const calm: Day = structuredClone(d);
  calm.signals[0].books.firm = structuredClone(d.signals[0].books.copy);
  assert.equal(say(calm, END), "The firm lost ₹1,510 on Monday 21 December | The same rules without AI lost ₹1,848, and the 30% book lost ₹31,016.");
  for (const s of calm.signals) s.books.firm = { state: "none", why: "Vetoed" };
  assert.match(say(calm, END), /^The firm did not trade on Monday 21 December \| The rule wanted to trade 2 times, and the firm stayed out each time\. \| The same rules/);
});

test("every minute of the day has something to say, without holes in the text", () => {
  for (let n = 1; n <= r.day.path!.c.length; n++) assert.doesNotMatch(say(r.day, n), /undefined|NaN|null|\.\.|\s\|\s*$/, `minute ${n}`);
});

test("money moves only when a trade is closed", () => {
  const at = (n: number, k: "firm" | "copy" | "chase") => moneyAt(r.accounts[k], r.day, n, k);
  assert.deepEqual([at(100, "firm"), at(100, "copy"), at(100, "chase")], [500000, 500000, 500000]);
  assert.deepEqual([at(254, "copy"), at(255, "copy"), at(354, "firm"), at(355, "firm")], [500000, 498844, 500000, 499646]);
  assert.equal(at(355, "chase"), r.accounts.chase.equity);
});

test("while a trade is live, the record decides and not the clock", () => {
  const s: Story = structuredClone(r.day.signals[1]);
  s.books.firm = { state: "waiting", lots: 1 };
  assert.equal(phase(s, 285, "firm", true), "buying"); // the meeting is over although its last minute is not on the chart yet
  s.books.firm = { state: "review", lots: 1 };
  s.meeting = null;
  assert.equal(phase(s, 285, "firm", true), "deciding");
  const d: Day = { ...r.day, signals: [r.day.signals[0], s] };
  assert.match(say(d, 285, { now: { day: d.date, stage: "Four analysts are studying the market" } }), /Four analysts are studying the market\.$/);
  s.books.firm = { state: "open", lots: 1, p_in: 681.59, in: "14:03" };
  s.last = { price: 749.7, at: "14:20" };
  assert.match(say(d, 305, { now: { day: d.date, stage: "" } }), /worth ₹14,994 now \(\+10\.0%\)/);
  s.last = { price: 700, at: "14:02" }; // from before the purchase, so it says nothing about the result
  assert.match(say(d, 288, { now: { day: d.date, stage: "" } }), /The firm paid ₹13,632\. \| It sells/);
});

test("a day without a signal, and levels for the next check", () => {
  const quiet: Day = { date: "2026-12-28", signals: [], path: { c: Array(356).fill(20), lo: Array(356).fill(-300), hi: Array(356).fill(300) } };
  assert.match(say(quiet, END), /^No signal on Monday 28 December \|/);
  assert.match(say(quiet, END, { now: null }), /^No signal today \|/);
  assert.match(say(quiet, 300), /^No more trades today/);
  const now = { day: quiet.date, stage: "", next: { at: "12:30", above: 85420, below: 84910 } };
  assert.match(say(quiet, 170, { now }), /Above 85,420 at 12:30 pm, the rule buys a call.*Below 84,910 it buys a put/);
});

test("the rule buys only when the SENSEX has just left its range", () => {
  const out = (from: number, x: number): Day => ({ date: "2026-12-28", signals: [], path: { c: Array.from({ length: 356 }, (_, k) => (k >= from ? x : 0)), lo: Array(356).fill(-300), hi: Array(356).fill(300) } });
  const now = { day: "2026-12-28", stage: "", next: { at: "11:00", above: 85420, below: 84910 } };
  assert.match(say(out(80, 400), 90, { now }), /Above 85,420 at 11:00 am, the rule buys a call/); // it left after the 10:30 check
  assert.match(say(out(74, 400), 90, { now }), /It was above that range at the last check, so the rule buys no call until a check finds it inside again\. Below 84,910 at 11:00 am, it buys a put/);
  assert.match(say(out(74, -400), 90, { now }), /It was below that range at the last check, so the rule buys no put until a check finds it inside again\. Above 85,420 at 11:00 am, it buys a call/);
  assert.match(say(out(74, 400), 90), /It was outside at the last check, so the rule waits until a check finds it inside again\.$/);
  assert.doesNotMatch(say(out(0, 400), 10), /at the last check/);
});

test("the option's price follows the minutes", () => {
  const s: Story = structuredClone(r.day.signals[1]);
  assert.equal(priceAt(s, END), null);
  s.track = Array.from({ length: END - s.i }, (_, k) => 700 + k);
  assert.deepEqual([s.i, s.i + 1, s.i + 2, END, END + 1].map((n) => priceAt(s, n)), [null, 700, 701, 769, 769]);
  assert.equal(priceAt(s, s.i + 3, false, s.books.firm.in), null); // bought at 2:03 pm: the first price after that ends at 2:04
  assert.equal(priceAt(s, s.i + 4, false, s.books.firm.in), 703);
  assert.deepEqual(CHECKS.map((n) => plain(clockAt(n))), ["11:00 am", "11:30 am", "12:00 pm", "12:30 pm", "1:00 pm", "1:30 pm", "2:00 pm"]);
});

test("a playback visits every minute once, and every step of the meeting in order", () => {
  const seen: number[] = [];
  const steps: number[] = [];
  let last = { n: 0, heard: 0 };
  for (let ms = 0; ms < 60000; ms += 10) {
    const x = playback(r.day, 75, ms);
    assert.ok(x.n >= last.n, "never goes back");
    if (x.n !== last.n) seen.push(x.n);
    if (x.n >= 285 && x.n < 287 && steps.at(-1) !== x.heard) steps.push(x.heard);
    last = x;
  }
  assert.deepEqual(seen, Array.from({ length: END - 74 }, (_, k) => 75 + k));
  assert.deepEqual(steps, [0, 1, 2, 3, 4]);
  assert.deepEqual(last, { n: END, heard: 5 });
  const meeting = r.day.signals[1];
  assert.deepEqual([284, 285, 286, 287, 300].map((n) => heardAt(meeting, n)), [0, 0, 2, 5, 5]);
  assert.deepEqual(Object.keys(answersAt(meeting, 1)).sort(), [...STEPS[0].seats].sort());
  assert.equal(Object.keys(answersAt(meeting, 5)).length, 10);
  assert.deepEqual(answersAt(r.day.signals[0], 5), {});
});

test("a meeting that ends in the minute it began still plays", () => {
  const d: Day = structuredClone(r.day);
  d.signals[1].meeting!.ended = "14:00";
  d.signals[1].books.firm.in = "14:01";
  const heard = new Set(Array.from({ length: 6000 }, (_, k) => playback(d, 280, k * 2)).filter((x) => x.n === 285).map((x) => x.heard));
  assert.deepEqual([...heard], [0, 1, 2, 3, 4]);
});

test("a day that was stopped before its end says so, and what was held", () => {
  const cut = (n: number) => { const t = cutShort(r.day, n); return plain([t.title, ...t.text].join(" | ")); };
  assert.equal(cut(170), "The record stops at 12:05 pm | The firm was stopped before the day was over. | Start it again on the Mac with ./firm.sh, and it completes the day. Until then it misses new signals.");
  assert.match(cut(300), /^The record stops at 2:15 pm \| The firm was stopped before the day was over\. It was holding a put\. \|/);
});

test("a sale that is booked a minute after 3:10 pm still ends the day", () => {
  const d: Day = structuredClone(r.day);
  const s = d.signals.at(-1)!;
  for (const k of ["firm", "copy", "chase"] as const) if (s.books[k].state === "closed") s.books[k].out = "15:11";
  assert.equal(phase(s, END), "closed");
  assert.equal(say(d, END), say(r.day, END));
  assert.equal(moneyAt(r.accounts.firm, d, END, "firm"), r.accounts.firm.equity);
});

test("the hidden headlines cover everything that is said during the day", () => {
  const all = headlines(r.day);
  const kind = (x: { title: string; text: string[] }) => [x.title, ...x.text].join(" ").replace(/[\d.,:]+/g, "0");
  const long = new Map(all.map((x) => [kind(x), [x.title, ...x.text].join("").length]));
  assert.ok(all.length > 5 && all.length < 40, String(all.length));
  for (let n = 1; n <= END; n++) {
    const t = tell(r.day, n);
    assert.ok([t.title, ...t.text].join("").length <= (long.get(kind(t)) ?? 0), clockAt(n));
  }
});
