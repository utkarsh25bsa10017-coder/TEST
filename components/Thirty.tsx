"use client";

import { useMemo, useRef, useState } from "react";
import { count, date, pct, pctSigned, rs, rsRound, rsShort } from "@/lib/format";
import { bets, simulate, withoutBest, type Bet } from "@/lib/sim";
import type { Evidence } from "@/lib/types";
import { Lines } from "./Lines";
import { Figures } from "./Table";
import { useWidth } from "./useWidth";

const [FLOOR, CEILING] = [-1, 1.5];

/** Each week's change in the account. The scale stays put, so a bigger bet visibly makes bigger weeks both ways. */
function Weeks({ change, weeks, target }: { change: number[]; weeks: string[]; target: number }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const [at, setAt] = useState<number | null>(null);
  const small = W < 600;
  const H = small ? 230 : 280;
  const [L, R, T, B] = [small ? 48 : 58, 4, 18, 24];
  const step = (W - L - R) / weeks.length;
  const x = (i: number) => L + step * i;
  const y = (v: number) => T + ((H - T - B) * (CEILING - v)) / (CEILING - FLOOR);
  const top = change.indexOf(Math.max(...change));
  const years = weeks.map((d, i) => ({ i, year: d.slice(0, 4) })).filter((d, k, v) => !k || v[k - 1].year !== d.year);
  const gap = step > 5 ? 2 : step > 3 ? 1 : 0.5;
  const find = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(weeks.length - 1, Math.floor((e.clientX - r.left - L) / step))));
  };
  const off = () => setAt(null);
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Change in the account in each of ${weeks.length} weeks, against a target of ${pctSigned(target)}`} onPointerMove={find} onPointerDown={find} onPointerLeave={off} onPointerCancel={off}>
        {[-1, -0.5, 0, 0.5, 1, 1.5].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v ? "var(--line)" : "var(--soft)"} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">
              {pctSigned(v)}
            </text>
          </g>
        ))}
        <text className="mark" x={L - 8} y={y(target) + 4} textAnchor="end">
          {pctSigned(target)}
        </text>
        {years.map(({ i, year }, k) => (years[k + 1]?.i ?? weeks.length) * step - i * step > 34 && (
          <text key={year} x={x(i)} y={H - 6}>
            {year}
          </text>
        ))}
        {at !== null && <rect x={x(at) - 1} y={T} width={step + 1} height={H - T - B} fill="var(--tint)" />}
        {change.map((v, i) => {
          const [a, b] = [y(Math.min(CEILING, Math.max(v, 0))), y(Math.max(FLOOR, Math.min(v, 0)))];
          return b - a > 0.2 && <rect key={weeks[i]} x={x(i)} y={a} width={Math.max(1, step - gap)} height={b - a} rx={step > 5 ? 1.5 : 0} fill={v >= target ? "var(--firm)" : "var(--mute)"} />;
        })}
        <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--ink)" strokeWidth="1.5" />
        {change[top] > CEILING && (
          <text className="mark" x={Math.min(W - R - 4, x(top) + step + 4)} y={T + 10} textAnchor={x(top) > W * 0.85 ? "end" : "start"}>
            {pctSigned(change[top])}
          </text>
        )}
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
      </svg>
      {at !== null && (
        <div className="tip" style={x(at) > W * 0.55 ? { right: W - x(at) + 12, top: T } : { left: x(at) + step + 12, top: T }}>
          <strong>Week of {date(weeks[at])}</strong>
          <dl>
            <dt>Change</dt>
            <dd>{pctSigned(change[at], 1)}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}

/** All tested trades from best to worst. */
function Sorted({ all, best }: { all: Bet[]; best: number }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const [at, setAt] = useState<number | null>(null);
  const sorted = useMemo(() => [...all].sort((a, b) => b.ret - a.ret), [all]);
  const small = W < 600;
  const H = small ? 240 : 300;
  const [L, R, T, B] = [small ? 48 : 58, 4, 14, 24];
  const step = (W - L - R) / sorted.length;
  const [lo, hi] = [-1.05, 4.7];
  const y = (v: number) => T + ((H - T - B) * (hi - v)) / (hi - lo);
  const x = (i: number) => L + step * i;
  const losers = sorted.findIndex((t) => t.ret < 0);
  const gap = step > 4 ? 1 : 0.4;
  const find = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(sorted.length - 1, Math.floor((e.clientX - r.left - L) / step))));
  };
  const off = () => setAt(null);
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`${sorted.length} tested trades from best to worst, as a percentage of the price paid`} onPointerMove={find} onPointerDown={find} onPointerLeave={off} onPointerCancel={off}>
        {[-1, 0, 1, 2, 3, 4].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v ? "var(--line)" : "var(--soft)"} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">
              {pctSigned(v)}
            </text>
          </g>
        ))}
        {at !== null && <rect x={x(at) - 1} y={T} width={step + 2} height={H - T - B} fill="var(--tint)" />}
        {sorted.map((t, i) => {
          const [a, b] = [y(Math.max(t.ret, 0)), y(Math.min(t.ret, 0))];
          return b - a > 0.2 && <rect key={i} x={x(i)} y={a} width={Math.max(0.8, step - gap)} height={b - a} fill={i < best ? "var(--firm)" : "var(--mute)"} />;
        })}
        <text className="mark" x={x(best) + 8} y={y(3.4)}>
          The {best} best trades
        </text>
        <text className="name" x={x(best) + 8} y={y(3.4) + 18}>
          made nearly all of the profit
        </text>
        <text className="name" x={(x(losers) + W - R) / 2} y={y(0) - 8} textAnchor="middle">
          {count(sorted.length - losers, "trade")} lost money
        </text>
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
      </svg>
      {at !== null && (
        <div className="tip" style={x(at) > W * 0.55 ? { right: W - x(at) + 12, top: T } : { left: x(at) + step + 12, top: T }}>
          <strong>
            Number {at + 1} of {sorted.length}
          </strong>
          <dl>
            <dt>{date(sorted[at].date)}</dt>
            <dd>{pctSigned(sorted[at].ret, 0)}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}

export function Thirty({ rule }: { rule: Evidence["rule"] }) {
  const [stake, setStake] = useState(50);
  const [fewer, setFewer] = useState(false);
  const all = useMemo(() => bets(rule), [rule]);
  const used = useMemo(() => (fewer ? withoutBest(all, rule.best) : all), [all, fewer, rule.best]);
  const run = useMemo(() => simulate(used, rule.weeks.length, rule.capital, stake / 100, rule.target), [used, rule, stake]);
  const weeks = rule.weeks.length;
  const ruined = run.broke !== null;
  return (
    <>
      <section className="panel sim">
        <form onSubmit={(e) => e.preventDefault()}>
          <label className="stake">
            <span>
              Bet <output>{stake}%</output> of the account on every trade
            </span>
            <input type="range" min={1} max={100} value={stake} onChange={(e) => setStake(Number(e.target.value))} aria-valuetext={`${stake} percent of the account`} />
          </label>
          <div className="presets" role="group" aria-label="Bet sizes to try">
            {[2, 5, 20, 50, 100].map((x) => (
              <button key={x} type="button" aria-pressed={stake === x} onClick={() => setStake(x)}>
                {x}%
              </button>
            ))}
          </div>
          <label className="switch">
            <input type="checkbox" checked={fewer} onChange={(e) => setFewer(e.target.checked)} />
            Without the {rule.best} best trades
          </label>
        </form>
        <dl className="figures-row" aria-live="polite">
          <div>
            <dt>Weeks at {pctSigned(rule.target)}</dt>
            <dd>
              {run.hits} <small>of {weeks}</small>
            </dd>
          </div>
          <div>
            <dt>{rsRound(rule.capital)} became</dt>
            <dd>{rsShort(run.end)}</dd>
          </div>
          <div>
            <dt>Biggest fall</dt>
            <dd>{pct(run.fall)}</dd>
          </div>
          <div>
            <dt>Worst week</dt>
            <dd>{pct(run.worst)}</dd>
          </div>
        </dl>
        <h2>Change in each week</h2>
        <p className="hint">
          <i className="key firm" />
          Weeks that reached the {pctSigned(rule.target)} line. All others are grey.
        </p>
        <Weeks change={run.change} weeks={rule.weeks} target={rule.target} />
        <h2>Money in the account</h2>
        <p className="hint">{ruined ? `By week ${run.broke} less than a tenth of the money was left.` : "Each line up the side is ten times the one below it."}</p>
        <Lines label={`The account at the end of each week when ${stake}% is bet on every trade`} dates={rule.weeks} height={240} log={[5000, 5e7]} format={rsShort} tick={rsRound} mark={{ value: rule.capital, name: "Start" }} lines={[{ id: "money", name: "Account", colour: "var(--firm)", values: run.ends }]} />
        <Figures
          name="Compare bet sizes in a table"
          head={["Bet", "Weeks at +30%", "Became", "Without the best 8", "Biggest fall"]}
          rows={rule.table.map((t) => [pct(t.stake), `${t.hits} of ${t.weeks}`, rsShort(t.end), rsShort(t.end_without_best), pct(t.fall)])}
        />
      </section>
      <section className="panel">
        <h2>Every tested trade, best to worst</h2>
        <p className="hint">
          What each option made or lost, as a share of the price paid for it, after charges and slippage. The average is {pctSigned(rule.all.average, 1)}. Without the {rule.best} best it is {pctSigned(rule.all.without_best, 1)}.
        </p>
        <Sorted all={all} best={rule.best} />
        <Figures
          name="Show the average with its margin of error"
          head={["Period", "Trades", "Average", "95% range", "Made money"]}
          rows={[
            ["All three years", rule.all],
            [`Since ${date(rule.sealed.since)}, its option results kept aside until the end`, rule.sealed],
          ].map(([name, x]) => {
            const s = x as Evidence["rule"]["all"];
            return [name as string, String(s.trades), pctSigned(s.average, 1), `${pctSigned(s.lo, 1)} to ${pctSigned(s.hi, 1)}`, pct(s.won)];
          })}
        />
        <p className="hint">Money figures start from {rs(rule.capital)} of practice money.</p>
      </section>
    </>
  );
}
