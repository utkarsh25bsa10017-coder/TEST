import { clock, clockAt, count, rs, rsSigned, sentence, whole } from "./format.ts";
import type { Answer, Answers, Book, BookId, Day, Notes, Path, Signal, Story } from "./types.ts";

/** Time is counted in finished minutes since 9:15 am, so 105 is 11:00 am. */
export const END = 355; // 3:10 pm, when everything is sold
export const CHECKS = [105, 135, 165, 195, 225, 255, 285]; // a trade can start at 11:00 am, 11:30 am ... 2:00 pm
export const BOOKS: Record<BookId, string> = { firm: "The firm", copy: "Same rules, no AI", chase: "30% book" };
export const BOOK_IDS: BookId[] = ["firm", "copy", "chase"];
/** The AI seats in the order in which they answer. Those in one group answer together. */
export const STEPS = [["technical", "positioning", "volatility", "news"], ["head_research"], ["pm"], ["desk_head", "cro", "cco"], ["cio"]];

export const optionOf = (s: { side: number }) => (s.side > 0 ? "call" : "put");
export const nameOf = (s: Signal) => `${s.strike ? `${whole(s.strike)} ` : ""}${optionOf(s)}`;
/** The index level that lies `v` thousandths of a percent from the open. */
export const levelOf = (p: Path, v: number) => (p.open ?? 0) * (1 + v / 1e5);

export const isActive = (b: Book) => b.state === "open" || b.state === "waiting" || b.state === "review";
export const resultOf = (day: Day | null, who: BookId) => (day?.signals ?? []).reduce((sum, s) => sum + (s.books[who].net ?? 0), 0);

/** Profit or loss on an option that is still held, before the costs of selling it. */
export function openGain(s: Story, who: BookId): number | null {
  const b = s.books[who];
  return b.state === "open" && s.last && s.lot && s.last.at > b.in! ? (s.last.price - b.p_in!) * b.lots! * s.lot : null;
}

export type Check = { n: number; above: number; below: number; value: number | null; word: string; signal: Signal | null };

/** The checks of one day: the levels that start a trade and, once a check is over, what it found. Distances are from the open. */
export function checks(path: Path, signals: Signal[]): Check[] {
  return CHECKS.map((n) => {
    const [above, below] = [path.hi[n - 1], path.lo[n - 1]];
    const value = path.c[n - 1] ?? null;
    const signal = signals.find((s) => s.i === n) ?? null;
    const word = signal ? `Buy ${optionOf(signal)}` : value === null ? "" : value > above ? "Still above" : value < below ? "Still below" : "Inside";
    return { n, above, below, value, word, signal };
  });
}

/** Why the option was sold, as a sentence. */
export function whySold(s: Signal): string {
  if (s.why_out === "end of day") return "Sold at 3:10 pm, when every trade ends.";
  if (s.why_out.includes("fell back inside")) return `Sold because the SENSEX was back inside its range at the ${clockAt(s.end ?? END)} check.`;
  return s.why_out ? sentence(`Sold because ${s.why_out}`) : "";
}

const TITLES: Record<string, string> = { full: "Full size", half: "Half size", skip: "Skip", approve: "Approve", halve: "Halve", veto: "Veto" };
/** What an AI seat answered, in a word or two, and whether that stopped the trade. */
export function answerOf(a: Answer): { word: string; no: boolean } {
  const x = a.size ?? a.decision;
  return x ? { word: TITLES[x] ?? x, no: x === "veto" || x === "skip" } : { word: `${Math.round(a.chance_of_profit ?? 0)}%`, no: false };
}

/** Which seats are being asked right now, given the answers so far. */
export const asked = (answers: Answers): string[] => STEPS.find((group) => group.some((id) => !answers[id]))?.filter((id) => !answers[id]) ?? [];

export type Line = { at: string; text: string };

/** What the firm did on a day and how its bot fared, newest first. */
export function log(day: Day | null, notes: Notes | null, date: string): Line[] {
  const out: Line[] = (notes?.day === date ? notes.lines : []).map(([at, text]) => ({ at, text: sentence(text) }));
  for (const s of day?.date === date ? day.signals : []) {
    out.push({ at: s.at, text: `SENSEX ${s.side > 0 ? "above" : "below"} its range${s.level ? ` at ${whole(s.level)}` : ""}. The rule buys the ${nameOf(s)}.` });
    const f = s.books.firm;
    if (s.meeting) out.push({ at: s.meeting.ended, text: f.state === "none" ? sentence(f.why || "The AI review ended without a trade") : `AI review passed: ${count(f.lots ?? 0, "lot")}.` });
    else if (f.state === "none") out.push({ at: s.at, text: sentence(f.why ?? "No trade") });
    if (f.in) out.push({ at: f.in, text: `Bought ${count(f.lots ?? 0, "lot")} at \u20b9${f.p_in!.toFixed(1)}.` });
    if (f.out) out.push({ at: f.out, text: `Sold at \u20b9${f.p_out!.toFixed(1)}. Result ${rsSigned(f.net ?? 0)}.` });
  }
  return out
    .map((x, i) => ({ x, i }))
    .sort((p, q) => q.x.at.localeCompare(p.x.at) || q.i - p.i)
    .map(({ x }) => ({ at: clock(x.at), text: x.text }));
}

/** What one account holds or did about a signal, in a few words. */
export function outcome(b: Book): string {
  if (b.state === "closed") return rsSigned(b.net ?? 0);
  return { none: "No trade", review: "AI review", waiting: "Buying", open: `${count(b.lots ?? 0, "lot")} open` }[b.state];
}

export const paid = (s: Signal, b: Book) => (b.cost ? rs(b.cost) : b.p_in && s.lot ? rs(b.p_in * (b.lots ?? 0) * s.lot) : "");
