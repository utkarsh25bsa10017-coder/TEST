import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { answerOf, asked, checks, log, openGain, outcome, resultOf, whySold } from "../lib/day.ts";
import { clock, clockAt, clockOf, date, longDate, minuteOf, pct, pctSigned, rs, rsRound, rsShort, rsSigned, sentence, shortDay, span } from "../lib/format.ts";
import type { Day, Rehearsal, Snapshot, Story } from "../lib/types.ts";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const r: Rehearsal = read("rehearsal");
const plan = (read("last") as Snapshot).plan;
const plain = (x: string) => x.replaceAll("\u2060", "").replaceAll("\u00a0", " ");

test("numbers, times and dates", () => {
  assert.equal(plain(rs(500354)), "₹5,00,354");
  assert.equal(plain(rs(-354)), "−₹354");
  assert.equal(plain(rs(-0.4)), "₹0");
  assert.equal(plain(rsSigned(1200)), "+₹1,200");
  assert.deepEqual([755146, 6595672, 99999, 4.2e12, 99.97e5].map((x) => plain(rsShort(x))), ["₹7.6 lakh", "₹66.0 lakh", "₹99,999", "₹420000 crore", "₹1.0 crore"]);
  assert.deepEqual([pct(0.0899, 1), pct(-0.2376), pct(-0.001), pctSigned(0.0899, 1), pctSigned(-0.05), pctSigned(0), pct(4.5758)].map(plain), ["9.0%", "−24%", "0%", "+9.0%", "−5%", "0%", "458%"]);
  assert.deepEqual(["09:16", "12:05", "14:03", "00:30"].map((x) => plain(clock(x))), ["9:16 am", "12:05 pm", "2:03 pm", "12:30 am"]);
  assert.deepEqual([clockAt(0), clockAt(105), clockAt(355), clockOf(660), clockOf(910)].map(plain), ["9:15 am", "11:00 am", "3:10 pm", "11:00 am", "3:10 pm"]);
  assert.deepEqual([25e5, -5e7, 5e4, 0].map((x) => plain(rsRound(x))), ["₹25 lakh", "−₹5 crore", "₹50,000", "₹0"]);
  assert.deepEqual(["About zero", "It lost.", "", "-5.6% (range -₹9 to 2022-2026)"].map((x) => plain(sentence(x))), ["About zero.", "It lost.", "", "−5.6% (range −₹9 to 2022-2026)."]);
  assert.deepEqual(["Don't wait", 'He said "no."', "Sold at 3:10 pm (late)"].map(sentence), ["Don\u2019t wait.", 'He said "no."', "Sold at 3:10\u00a0pm (late)."]);
  assert.deepEqual([54 * 36e5, 5.2 * 36e5, 28 * 6e4 + 41e3, 9e3, -5].map((x) => plain(span(x))), ["2 d 6 h", "5 h 12 min", "28:41", "0:09", "0:00"]);
  assert.equal(minuteOf("14:00"), 285);
  assert.deepEqual([date("2026-12-21"), longDate("2026-12-21"), shortDay("2026-12-28")].map(plain), ["21 Dec 2026", "Monday 21 December", "Mon 28 Dec"]);
});

test("the table of checks shows what each check found", () => {
  const rows = checks(r.day.path!, r.day.signals);
  assert.deepEqual(rows.map((x) => `${plain(clockAt(x.n))} ${x.word}`), ["11:00 am Inside", "11:30 am Buy put", "12:00 pm Still below", "12:30 pm Still below", "1:00 pm Still below", "1:30 pm Inside", "2:00 pm Buy put"]);
  assert.deepEqual(rows.filter((x) => x.signal).map((x) => x.n), r.day.signals.map((s) => s.i));
});

test("before the open there are levels, but no results", () => {
  if (!plan) return;
  const rows = checks(plan.path, []);
  assert.equal(rows.length, 7);
  for (const x of rows) assert.ok(x.above > 0 && x.below < 0 && x.value === null && x.word === "");
});

test("the log tells the day backwards", () => {
  const lines = log(r.day, { day: r.day.date, lines: [["09:01", "Bot started"], ["13:20", "No internet. Trying again every minute"]] }, r.day.date).map((x) => plain(`${x.at} ${x.text}`));
  assert.equal(lines.at(-1), "9:01 am Bot started.");
  assert.ok(lines.includes("1:20 pm No internet. Trying again every minute."));
  assert.match(lines[0], /^3:10 pm Sold at ₹667\.8\. Result −₹354\.$/);
  assert.equal(lines.filter((x) => /Bought|Sold/.test(x)).length, 2); // only the firm's own trades
  assert.ok(lines.includes("2:00 pm SENSEX below its range. The rule buys the 83,400 put."), lines.join("\n"));
  const live = { ...r.day, signals: [{ ...r.day.signals[1], level: 83412.4 }] };
  assert.ok(log(live, null, r.day.date).some((x) => x.text.startsWith("SENSEX below its range at 83,412. The rule buys")));
  assert.ok(lines.some((x) => /AI review passed: 1 lot\.$/.test(x)));
  for (const x of lines) assert.doesNotMatch(x, /undefined|NaN|null|\.\./);
  assert.deepEqual(log(r.day, { day: "2026-12-20", lines: [["09:01", "Old"]] }, "2026-12-28"), []); // another day's lines stay out
});

test("results count only what is sold, and an open gain only prices from after the purchase", () => {
  assert.equal(resultOf(r.day, "firm"), r.day.signals.reduce((a, s) => a + (s.books.firm.net ?? 0), 0));
  assert.equal(resultOf(null, "firm"), 0);
  const s: Story = structuredClone(r.day.signals[1]);
  s.books.firm = { state: "open", lots: 2, p_in: 600, in: "14:03" };
  s.last = { price: 650, at: "14:20" };
  assert.equal(openGain(s, "firm"), 50 * 2 * s.lot!);
  s.last = { price: 650, at: "14:02" };
  assert.equal(openGain(s, "firm"), null);
  assert.equal(outcome(s.books.firm), "2 lots open");
  assert.equal(outcome({ state: "none" }), "No trade");
  assert.match(whySold({ ...s, why_out: "end of day", end: 355 }), /3:10 pm/);
  assert.equal(whySold({ ...s, why_out: "" }), "");
});

test("the AI seats are asked group by group", () => {
  const some = { reason: "x" };
  assert.deepEqual(asked({}), ["technical", "positioning", "volatility", "news"]);
  assert.deepEqual(asked({ technical: some, news: some }), ["positioning", "volatility"]);
  assert.deepEqual(asked({ technical: some, news: some, positioning: some, volatility: some, head_research: some, pm: some, cro: some }), ["desk_head", "cco"]);
  assert.deepEqual([answerOf({ chance_of_profit: 41.6 }), answerOf({ size: "skip" }), answerOf({ decision: "approve" }), answerOf({ decision: "veto" })], [
    { word: "42%", no: false },
    { word: "Skip", no: true },
    { word: "Approve", no: false },
    { word: "Veto", no: true },
  ]);
});

test("nothing private is in the published data", () => {
  const all = ["rehearsal", "last", "evidence"].map((x) => fs.readFileSync(new URL(`../data/${x}.json`, import.meta.url), "utf8")).join("");
  assert.doesNotMatch(all, /\/Users\/|@gmail|site\.json|"key"/);
  const days: Day[] = [r.day];
  assert.equal(days[0].signals.length, r.signals.length);
});
