import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { bets, simulate, withoutBest } from "../lib/sim.ts";
import type { Evidence } from "../lib/types.ts";

const { rule }: Evidence = JSON.parse(fs.readFileSync(new URL("../data/evidence.json", import.meta.url), "utf8"));
const near = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`);

test("the simulator gives the same results as the bot's own table", () => {
  const all = bets(rule);
  const fewer = withoutBest(all, rule.best);
  assert.equal(all.length, rule.all.trades);
  assert.equal(fewer.length, all.length - rule.best);
  for (const t of rule.table) {
    const x = simulate(all, rule.weeks.length, rule.capital, t.stake, rule.target);
    assert.equal(x.hits, t.hits, `weeks at 30%, betting ${t.stake}`);
    assert.equal(x.broke, t.broke_week, `broke, betting ${t.stake}`);
    near(x.end, t.end, "end");
    near(x.fall, t.fall, "fall");
    near(x.best, t.best_week, "best week");
    near(x.worst, t.worst_week, "worst week");
    near(simulate(fewer, rule.weeks.length, rule.capital, t.stake, rule.target).end, t.end_without_best, "end without the best");
  }
});

test("averages match the test report", () => {
  const all = bets(rule);
  const mean = (x: { ret: number }[]) => x.reduce((s, y) => s + y.ret, 0) / x.length;
  near(mean(all), rule.all.average, "average");
  near(mean(withoutBest(all, rule.best)), rule.all.without_best, "average without the best");
});
