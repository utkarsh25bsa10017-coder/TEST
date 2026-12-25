import type { Evidence } from "./types.ts";

export type Bet = { date: string; week: number; ret: number };
export type Run = {
  /** The account at the end of every week, and that week's change. */
  ends: number[];
  change: number[];
  end: number;
  fall: number;
  hits: number;
  best: number;
  worst: number;
  /** First week that ended with less than a tenth of the money, counted from 1. */
  broke: number | null;
};

const monday = (x: string) => {
  const t = new Date(`${x}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
};

/** Every tested trade with the week it belongs to, oldest first. */
export function bets(rule: Evidence["rule"]): Bet[] {
  const at = new Map(rule.weeks.map((w, i) => [w, i]));
  return rule.trades.map(([date, , ret]) => {
    const week = at.get(monday(date));
    if (week === undefined) throw new Error(`No week for ${date}`);
    return { date, week, ret };
  });
}

/** The same trades without the `n` biggest winners. */
export function withoutBest(all: Bet[], n: number): Bet[] {
  const top = new Set([...all.keys()].sort((a, b) => all[b].ret - all[a].ret).slice(0, n));
  return all.filter((_, i) => !top.has(i));
}

/** What happens to an account that puts `stake` of itself into every trade. Same sums as firm/stats.py. */
export function simulate(all: Bet[], weeks: number, start: number, stake: number, target: number): Run {
  const ends: number[] = [];
  const change: number[] = [];
  let money = start;
  let peak = start;
  let fall = 0;
  let broke: number | null = null;
  let k = 0;
  for (let w = 0; w < weeks; w++) {
    const before = money;
    for (; k < all.length && all[k].week === w; k++) {
      money *= 1 + stake * Math.max(all[k].ret, -1);
      peak = Math.max(peak, money);
      fall = Math.max(fall, 1 - money / peak);
    }
    ends.push(money);
    change.push(before > 0 ? money / Math.max(before, 1e-9) - 1 : 0);
    if (broke === null && money < start / 10) broke = w + 1;
  }
  return { ends, change, end: money, fall, broke, hits: change.filter((x) => x >= target).length, best: Math.max(...change), worst: Math.min(...change) };
}
