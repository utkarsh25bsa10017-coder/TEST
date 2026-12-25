"use client";

import { useMemo, useRef, useState } from "react";
import { date, pct, pctSigned, rsRound, rsShort } from "@/lib/format";
import { bets, simulate, withoutBest } from "@/lib/sim";
import type { Evidence } from "@/lib/types";
import { Tip, usePointer } from "./Tip";
import { useWidth } from "./useWidth";

const [FLOOR, CEILING] = [-1, 1.5];
/** While some money is left, almost everything must not be rounded to everything: 99.7%, not 100%. */
const lost = (x: number, left: number) => (Math.abs(x) > 0.99 && Math.round(left) ? pct(Math.trunc(x * 1000) / 1000, 1) : pct(x));

/** Each week's change in the account. The scale stays put, so a bigger bet visibly makes bigger weeks both ways. */
function Weeks({ change, weeks, target }: { change: number[]; weeks: string[]; target: number }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const H = W < 600 ? 230 : 280;
  const [L, R, T, B] = [1, 52, 18, 24];
  const step = (W - L - R) / weeks.length;
  const x = (i: number) => L + step * i;
  const y = (v: number) => T + ((H - T - B) * (CEILING - v)) / (CEILING - FLOOR);
  const top = change.indexOf(Math.max(...change));
  const years = weeks.map((d, i) => ({ i, year: d.slice(0, 4) })).filter((d, k, v) => !k || v[k - 1].year !== d.year);
  const gap = step > 5 ? 2 : step > 3 ? 1 : 0.5;
  const [at, on] = usePointer(box, (px) => Math.max(0, Math.min(weeks.length - 1, Math.floor((px - L) / step))));
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Change in the account in each of ${weeks.length} weeks, against a target of ${pctSigned(target)}`} {...on}>
        {[-1, -0.5, 0, 0.5, 1, 1.5].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v ? "var(--line)" : "var(--mute)"} />
            <text x={W - R + 7} y={y(v) + 4}>
              {pctSigned(v)}
            </text>
          </g>
        ))}
        <text className="mark" x={W - R + 7} y={y(target) + 3}>
          {pctSigned(target)}
        </text>
        {years.map(
          ({ i, year }, k) =>
            (years[k + 1]?.i ?? weeks.length) * step - i * step > 34 && (
              <text key={year} x={x(i)} y={H - 6}>
                {year}
              </text>
            ),
        )}
        {at !== null && <rect x={x(at) - 1} y={T} width={step + 1} height={H - T - B} fill="var(--band)" />}
        {change.map((v, i) => {
          const [a, b] = [y(Math.min(CEILING, Math.max(v, 0))), y(Math.max(FLOOR, Math.min(v, 0)))];
          return b - a > 0.2 && <rect key={weeks[i]} x={x(i)} y={a} width={Math.max(1, step - gap)} height={b - a} fill={v >= target ? "var(--firm)" : "var(--mute)"} />;
        })}
        <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--ink)" />
        {change[top] > CEILING && (
          <text className="mark" x={Math.min(W - R - 4, x(top) + step + 4)} y={T + 10} textAnchor={x(top) > W * 0.8 ? "end" : "start"}>
            {pctSigned(change[top])}
          </text>
        )}
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
      </svg>
      {at !== null && (
        <Tip x={x(at)} gap={step + 12} top={T} width={W - R}>
          <strong>Week of {date(weeks[at])}</strong> {pctSigned(change[at], 1)}
        </Tip>
      )}
    </div>
  );
}

export function Thirty({ rule }: { rule: Evidence["rule"] }) {
  const [stake, setStake] = useState(20);
  const [fewer, setFewer] = useState(false);
  const all = useMemo(() => bets(rule), [rule]);
  const used = useMemo(() => (fewer ? withoutBest(all, rule.best) : all), [all, fewer, rule.best]);
  const run = useMemo(() => simulate(used, rule.weeks.length, rule.capital, stake / 100, rule.target), [used, rule, stake]);
  const cells: [string, string][] = [
    [`Weeks at ${pctSigned(rule.target)}`, `${run.hits} of ${rule.weeks.length}`],
    [`${rsRound(rule.capital)} became`, rsShort(run.end)],
    ["Biggest fall", lost(run.fall, run.end)],
    ["Worst week", lost(run.worst, run.end)],
  ];
  return (
    <>
      <section>
        <h2>Try a bet size</h2>
        <label className="stake">
          <span>
            Share of the account in every trade: <output>{stake}%</output>
          </span>
          <input type="range" min={1} max={100} value={stake} onChange={(e) => setStake(Number(e.target.value))} aria-valuetext={`${stake} percent of the account`} />
        </label>
        <label className="check">
          <input type="checkbox" checked={fewer} onChange={(e) => setFewer(e.target.checked)} />
          Leave out the {rule.best} best trades
        </label>
        <dl className="figures" aria-live="polite">
          {cells.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h3>Change in each week</h3>
        <Weeks change={run.change} weeks={rule.weeks} target={rule.target} />
        <p className="note">Blue weeks reached {pctSigned(rule.target)}.</p>
      </section>
      <section>
        <h2>Bet sizes compared</h2>
        <table className="numbers">
          <thead>
            <tr>
              <th scope="col">Bet</th>
              <th scope="col">Weeks at {pctSigned(rule.target)}</th>
              <th scope="col">{rsRound(rule.capital)} became</th>
              <th scope="col">Without the {rule.best} best</th>
              <th scope="col">Biggest fall</th>
            </tr>
          </thead>
          <tbody>
            {rule.table.map((t) => (
              <tr key={t.stake}>
                <th scope="row">{pct(t.stake)}</th>
                <td>{t.hits}</td>
                <td>{rsShort(t.end)}</td>
                <td>{rsShort(t.end_without_best)}</td>
                <td>{lost(t.fall, t.end)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
