import { clock, clockAt, count, longDate, minuteOf, pct, pctSigned, rs, sentence, whole } from "./format.ts";
import type { Account, Answers, BookId, Day, Now, Story } from "./types.ts";

/** Time is counted in finished minutes since 9:15 am, so 105 is 11:00 am. */
export const END = 355; // 3:10 pm, when everything is sold
export const FIRST = 105; // trades can start at the half-hour checks from 11:00 am ...
export const LAST = 285; // ... to 2:00 pm
export const CHECKS = [105, 135, 165, 195, 225, 255, 285];
export const BOOKS: Record<BookId, string> = { firm: "The firm", copy: "Same rules, no AI", chase: "30% book" };
export const BOOK_IDS: BookId[] = ["firm", "copy", "chase"];

/** The order in which the AI seats speak at a meeting. */
export const STEPS: { name: string; seats: string[] }[] = [
  { name: "Study", seats: ["technical", "positioning", "volatility", "news"] },
  { name: "Weigh up", seats: ["head_research"] },
  { name: "Size", seats: ["pm"] },
  { name: "Approve", seats: ["desk_head", "cro", "cco"] },
  { name: "Decide", seats: ["cio"] },
];

export type Phase = "ahead" | "deciding" | "buying" | "holding" | "closed" | "refused";

export const optionOf = (s: { side: number }) => (s.side > 0 ? "call" : "put");

/** Where one account's side of a signal stands at minute `n`. `latest` means now, when the record itself knows best. */
export function phase(s: Story, n: number, who: BookId = "firm", latest = false): Phase {
  const b = s.books[who];
  if (n < s.i) return "ahead";
  if (!latest && who === "firm" && s.meeting && n < minuteOf(s.meeting.ended)) return "deciding";
  if (b.state === "review") return "deciding";
  if (b.state === "waiting") return "buying";
  if (b.state === "none") return "refused";
  if (!latest && b.in && n < minuteOf(b.in)) return "buying";
  return b.state === "closed" && (latest || n >= Math.min(END, minuteOf(b.out!))) ? "closed" : "holding";
}

/** The option's price at minute `n`, or null when no price from after `since` is known. The public practice run has none. */
export function priceAt(s: Story, n: number, latest = false, since = s.at): number | null {
  if (latest && s.last) return s.last.at > since ? s.last.price : null;
  return n > minuteOf(since) ? (s.track[Math.min(n - s.i, s.track.length) - 1] ?? null) : null;
}

/** What the account was worth at minute `n`, counting only finished trades. */
export function moneyAt(a: Account, day: Day | null, n: number, who: BookId, latest = false): number {
  if (latest || !day) return a.equity;
  const later = day.signals.filter((s) => s.books[who].state === "closed" && phase(s, n, who) !== "closed");
  return a.equity - later.reduce((sum, s) => sum + (s.books[who].net ?? 0), 0);
}

export const dayResult = (day: Day, who: BookId) => day.signals.reduce((sum, s) => sum + (s.books[who].net ?? 0), 0);

const ACTIVE: Phase[] = ["deciding", "buying", "holding"];
const result = (x: number) => (Math.round(x) === 0 ? "broke even" : `${x > 0 ? "made" : "lost"} ${rs(Math.abs(x))}`);

function place(day: Day, n: number): string {
  const { c, lo, hi } = day.path!;
  const x = c[n - 1];
  const far = Math.abs(x) < 5 ? "is level with its open" : `is ${pct(Math.abs(x) / 1e5, 2)} ${x > 0 ? "above" : "below"} its open`;
  return `The SENSEX ${far}. That is ${x > hi[n - 1] || x < lo[n - 1] ? "outside" : "inside"} its usual range for this time of day.`;
}

/** Where the SENSEX was at the last half-hour check up to minute `n`: above its usual range, below it, or inside (0). */
function sideBefore(day: Day, n: number): number {
  const { c, lo, hi } = day.path!;
  const k = n - ((n - 15) % 30) - 1; // the checks are at 9:30, 10:00, 10:30 ...
  return n < 15 ? 0 : c[k] > hi[k] ? 1 : c[k] < lo[k] ? -1 : 0;
}

/** What has to happen at the next check for a trade to start. The rule buys only when the SENSEX has just left its range. */
function plan(day: Day, n: number, levels: Now["next"]): string {
  const side = sideBefore(day, n);
  if (!levels) {
    if (side) return "It was outside at the last check, so the rule waits until a check finds it inside again.";
    return n < FIRST ? "A trade can start at the half-hour checks from 11:00 am to 2:00 pm, when the SENSEX has just left that range." : "If it is outside that range at the check, the rule buys an option.";
  }
  const at = clock(levels.at);
  if (side > 0) return `It was above that range at the last check, so the rule buys no call until a check finds it inside again. Below ${whole(levels.below)} at ${at}, it buys a put, which gains if the SENSEX falls.`;
  if (side < 0) return `It was below that range at the last check, so the rule buys no put until a check finds it inside again. Above ${whole(levels.above)} at ${at}, it buys a call, which gains if the SENSEX rises.`;
  return `Above ${whole(levels.above)} at ${at}, the rule buys a call, which gains if the SENSEX rises. Below ${whole(levels.below)} it buys a put, which gains if the SENSEX falls.`;
}

/** Why the option was sold, as a sentence. */
export function whySold(s: Story): string {
  if (s.why_out === "end of day") return "Every trade is closed at 3:10 pm.";
  if (s.why_out.includes("fell back inside")) return `The SENSEX was back inside its usual range at the ${clock(clock24(s.end ?? END))} check.`;
  return sentence(`${s.why_out[0].toUpperCase()}${s.why_out.slice(1)}`);
}
const clock24 = (n: number) => `${Math.floor((555 + n) / 60)}:${(555 + n) % 60}`;

export type Told = { title: string; text: string[] };

/** What the firm is doing at minute `n` of a day, in one line and a few sentences. */
export function tell(day: Day, n: number, live?: { now: Now | null }): Told {
  const latest = Boolean(live);
  const past = day.signals.filter((s) => s.i <= n);
  const s = past.at(-1);
  const others = s ? (["copy", "chase"] as BookId[]).some((k) => ACTIVE.includes(phase(s, n, k, latest))) : false;
  const mine = s ? phase(s, n, "firm", latest) : "ahead";

  if (s && (ACTIVE.includes(mine) || others)) {
    const what = optionOf(s);
    const b = s.books.firm;
    if (mine === "deciding") {
      return {
        title: "The AI seats are deciding",
        text: [
          `At ${clock(s.at)} the SENSEX was ${s.side > 0 ? "above" : "below"} its usual range. The rule wants to buy a ${what}, an option that gains if the SENSEX ${s.side > 0 ? "keeps rising" : "keeps falling"}.`,
          live?.now?.stage
            ? sentence(live.now.stage)
            : `Ten AI seats look at the trade in turn. ${(s.meeting?.planned_lots ?? b.lots ?? 1) > 1 ? "Any approver can shrink it or stop it." : "Any approver can stop it. One lot is too small to shrink."}`,
        ],
      };
    }
    if (mine === "buying") return { title: `Buying a ${what}`, text: [`The AI seats approved ${count(b.lots ?? 1, "lot")}. The order is filled at the next minute’s price.`] };
    if (mine === "holding") {
      const size = (b.lots ?? 0) * (s.lot ?? 0);
      const p = priceAt(s, n, latest, b.in);
      return {
        title: `Holding a ${what} since ${clock(b.in!)}`,
        text: [
          `The firm paid ${rs(b.p_in! * size)}.${p === null ? "" : ` That is worth ${rs(p * size)} now (${pctSigned(p / b.p_in! - 1, 1)}).`}`,
          "It sells when the SENSEX is back inside its usual range at a half-hour check, or at 3:10 pm.",
        ],
      };
    }
    const lead = mine === "closed" ? `Sold at ${clock(b.out!)}. The firm ${result(b.net ?? 0)}` : "The firm stayed out of this one";
    const holding = `The accounts that trade without AI are still holding the ${what}.`;
    return { title: lead, text: mine === "closed" ? [whySold(s), holding] : [sentence(b.why ?? ""), `The accounts that trade without AI bought the ${what} anyway.`].filter(Boolean) };
  }

  const nets = Object.fromEntries(BOOK_IDS.map((k) => [k, dayResult(day, k)])) as Record<BookId, number>;
  const traded = day.signals.some((x) => x.books.firm.state === "closed");
  if (n >= END) {
    const when = live ? "today" : `on ${longDate(day.date)}`;
    if (!day.signals.length) return { title: `No signal ${when}`, text: ["The SENSEX made no new move out of its usual range at the checks from 11:00 am to 2:00 pm, so nobody traded."] };
    const all = day.signals.length;
    const missed = day.signals.filter((x) => x.books.firm.state === "none");
    const why = missed.length === 1 ? sentence(missed[0].books.firm.why ?? "") : "";
    const rest = `The same rules without AI ${result(nets.copy)}, and the 30% book ${result(nets.chase)}.`;
    if (!traded) return { title: `The firm did not trade ${when}`, text: [all > 1 ? `The rule wanted to trade ${all} times, and the firm stayed out each time.` : why, rest].filter(Boolean) };
    const took = missed.length ? `The firm took ${all - missed.length} of the ${all} signals.${why ? ` About the one at ${clock(missed[0].at)}: ${why}` : ""}` : "";
    return { title: `The firm ${result(nets.firm)} ${when}`, text: [took, rest].filter(Boolean) };
  }

  if (s && mine === "closed" && n - minuteOf(s.books.firm.out!) < 15) return { title: `Sold at ${clock(s.books.firm.out!)}. The firm ${result(s.books.firm.net ?? 0)}`, text: [whySold(s)] };
  const here = place(day, n);
  if (n >= LAST) return { title: "No more trades today", text: [here, "The last check for a new trade was at 2:00 pm."] };
  const next = CHECKS.find((k) => k > n)!;
  return { title: `Watching. ${n < FIRST ? "First" : "Next"} check at ${clockAt(next)}`, text: [here, plan(day, n, live?.now?.next)] };
}

/** What to say about a day whose record ends at minute `n` because the firm was stopped. */
export function cutShort(day: Day, n: number): Told {
  const s = day.signals.findLast((x) => x.i <= n);
  const held = s && phase(s, n) === "holding" ? ` It was holding a ${optionOf(s)}.` : "";
  return { title: `The record stops at ${clockAt(n)}`, text: [`The firm was stopped before the day was over.${held}`, "Start it again on the Mac with ./firm.sh, and it completes the day. Until then it misses new signals."] };
}

/** Everything the headline says while a day is played back, each in its longest version. */
export function headlines(day: Day, top = END): Told[] {
  const long = new Map<string, Told>();
  const size = (t: Told) => t.title.length + t.text.join("").length;
  for (let n = 1; n <= top; n++) {
    const t = tell(day, n);
    const kind = [t.title, ...t.text].join(" ").replace(/[\d.,:]+/g, "0"); // the same words with other figures
    if (size(t) > size(long.get(kind) ?? { title: "", text: [] })) long.set(kind, t);
  }
  return [...long.values()];
}

/** The moments of a day worth jumping to. */
export function moments(day: Day): { n: number; label: string }[] {
  const out = day.signals.flatMap((s) => {
    const b = s.books.firm.state === "closed" || s.books.firm.state === "open" ? s.books.firm : null;
    return [
      { n: s.i, label: `${clock(s.at)} signal` },
      ...(b?.in && minuteOf(b.in) > s.i ? [{ n: minuteOf(b.in), label: `${clock(b.in)} bought` }] : []),
    ];
  });
  return out;
}

/** A moment of a day that is played back. `heard` counts the meeting steps that are over. */
export type Spot = { n: number; heard: number };

/** How many meeting steps are over when the day is looked at minute by minute. */
export function heardAt(s: Story, n: number): number {
  if (!s.meeting || n < s.i) return 0;
  const end = minuteOf(s.meeting.ended);
  return n >= end ? STEPS.length : Math.floor((STEPS.length * (n - s.i)) / (end - s.i));
}

/** The answers that had been given after `heard` steps. */
export const answersAt = (s: Story, heard: number): Answers =>
  Object.fromEntries(STEPS.slice(0, heard).flatMap((x) => x.seats.filter((id) => s.meeting?.answers[id]).map((id) => [id, s.meeting!.answers[id]])));

const MINUTE = 30; // milliseconds for an ordinary minute
const STEP = 800; // for one step of a meeting
const FILL = 600; // for the minute in which the order is filled

/** Where a playback that began at minute `from` is after `ms` milliseconds. Meetings run slower, so that they can be followed. */
export function playback(day: Day, from: number, ms: number, end = END): Spot {
  let left = ms;
  for (let n = from; n < end; n++) {
    const s = day.signals.find((x) => x.meeting && n >= x.i && n < Math.max(minuteOf(x.books.firm.in ?? x.meeting.ended), minuteOf(x.meeting.ended), x.i + 1));
    const over = s ? Math.max(minuteOf(s.meeting!.ended), s.i + 1) : 0;
    const long = !s ? MINUTE : n < over ? (STEPS.length * STEP) / (over - s.i) : FILL;
    if (left < long) return { n, heard: s && n < over ? Math.floor(((n - s.i) * long + left) / STEP) : STEPS.length };
    left -= long;
  }
  return { n: end, heard: STEPS.length };
}
