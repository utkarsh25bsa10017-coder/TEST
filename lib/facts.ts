import { evidence } from "./data";
import { STEPS } from "./day";
import { whole } from "./format";
import type { Facts } from "./types";

const { rule, org } = evidence;

export const facts: Facts = {
  odds: `In the tests ${whole(new Set(rule.trades.map(([day]) => day)).size)} of ${whole(rule.sessions)} days had a signal.`,
  won: rule.all.won,
  seats: Object.fromEntries(STEPS.flat().map((id) => [id, org.find((s) => s.id === id)!.title])),
};
