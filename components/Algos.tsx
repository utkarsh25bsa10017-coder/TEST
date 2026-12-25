"use client";

import { useMemo, useRef, useState } from "react";
import { clock, date, longDate, pct, rs, rsRound, rsShort, rsSigned, signed } from "@/lib/format";
import type { AlgoTrade, Evidence } from "@/lib/types";
import { Lines } from "./Lines";
import { useLive } from "./Live";
import { Figures } from "./Table";
import { useWidth } from "./useWidth";

type Row = Evidence["algos"]["rows"][number];

/** What an average trade makes before and after costs. */
function Costs({ rows }: { rows: Row[] }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const small = W < 600;
  const [L, R, T, B] = [small ? 8 : 176, 12, 26, 26];
  const each = small ? 46 : 34;
  const H = T + each * rows.length + B;
  const [lo, hi] = [-25, 10];
  const x = (v: number) => L + ((W - L - R) * (v - lo)) / (hi - lo);
  const y = (i: number) => T + each * i + (small ? 31 : 17);
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Points made by an average trade of each algo, before and after costs">
        {[-20, -10, 0, 10].map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={T - 4} y2={H - B} stroke={v ? "var(--line)" : "var(--soft)"} />
            <text x={x(v)} y={H - 8} textAnchor={v === 10 ? "end" : "middle"}>
              {v ? signed(v, 0) : "0"}
              {v === 10 ? " points" : ""}
            </text>
          </g>
        ))}
        <text className="name" x={x(rows[0].net)} y={14} textAnchor="middle">
          After costs
        </text>
        <text className="name" x={x(rows[0].gross)} y={14} textAnchor={small ? "end" : "middle"}>
          Before
        </text>
        {rows.map((r, i) => (
          <g key={r.name}>
            <text className="label" x={small ? L : L - 16} y={small ? y(i) - 14 : y(i) + 4} textAnchor={small ? "start" : "end"}>
              {r.name}
            </text>
            <line x1={x(r.net)} x2={x(r.gross)} y1={y(i)} y2={y(i)} stroke="var(--mute)" strokeWidth="3" />
            <circle cx={x(r.gross)} cy={y(i)} r="5.5" fill="var(--note)" stroke="var(--firm)" strokeWidth="2.5" />
            <circle cx={x(r.net)} cy={y(i)} r="6" fill="var(--firm)" />
            <title>{`${r.name}: ${signed(r.gross)} points before costs, ${signed(r.net)} after`}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}

const sum = (t: AlgoTrade[] = []) => t.reduce((s, x) => s + x.net, 0);

/** The ten algos on today's market, for signed-in visitors. */
function Bench() {
  const { state, bench, benchAge } = useLive();
  if (state !== "ok" || !bench) return null;
  const { now, last } = bench;
  const day = now ?? last;
  const running = bench.running && benchAge < 10;
  return (
    <section className="panel">
      <h2>{now ? (running ? `Live today, ${clock(now.at)}` : `${longDate(now.day)}, up to ${clock(now.at)}`) : last ? `Last session, ${longDate(last.day)}` : "Live from the first session"}</h2>
      {!day ? (
        <p>The ten algos run next to the firm and trade practice money too. Their results show up here after the first session.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Algo</th>
                <th scope="col">Trades</th>
                <th scope="col">Result</th>
                <th scope="col">Since the start</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(day.trades).map(([name, t]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>
                    {t.length}
                    {t.at(-1) && !t.at(-1)!.out ? ", one open" : ""}
                  </td>
                  <td>{rsSigned(sum(t))}</td>
                  <td>{rsSigned((bench.total[name]?.net ?? 0) + (now ? sum(t) : 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Algos({ algos }: { algos: Evidence["algos"] }) {
  const { rows, dates } = algos;
  const byTotal = useMemo(() => [...rows].sort((a, b) => b.line.at(-1)! - a.line.at(-1)!), [rows]);
  const [name, setName] = useState(rows[0].name);
  const row = rows.find((r) => r.name === name)!;
  return (
    <>
      <Bench />
      <section className="panel">
        <h2>Money made or lost since {date(algos.from)}</h2>
        <p className="hint">Each algo trades one lot of NIFTY futures. Choose one to follow its line.</p>
        <div className="fan">
          <select className="pick" aria-label="Algo" value={name} onChange={(e) => setName(e.target.value)}>
            {byTotal.map((r) => (
              <option key={r.name}>{r.name}</option>
            ))}
          </select>
          <ul className="picker">
            {byTotal.map((r) => (
              <li key={r.name}>
                <button type="button" aria-pressed={r.name === name} onClick={() => setName(r.name)}>
                  <span>{r.name}</span>
                  <span>{rsShort(r.line.at(-1)!)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div>
            <Lines label={`Total result of ${name} over time, with the other nine algos behind it`} dates={dates} height={380} format={rsShort} tick={rsRound} lines={rows.map((r) => ({ id: r.name, name: r.name, colour: r.name === name ? "var(--firm)" : "var(--mute)", values: r.line, quiet: r.name !== name }))} />
            <h3>{row.name}</h3>
            <p>{row.about}</p>
            <dl className="facts">
              <div>
                <dt>In all</dt>
                <dd>{rsShort(row.line.at(-1)!)}</dd>
              </div>
              <div>
                <dt>Trades a day</dt>
                <dd>{row.per_day.toFixed(1)}</dd>
              </div>
              <div>
                <dt>Made money</dt>
                <dd>{pct(row.won / 100)}</dd>
              </div>
              <div>
                <dt>A year before {algos.split.slice(0, 4)}</dt>
                <dd>{rs(row.year_first)}</dd>
              </div>
              <div>
                <dt>A year since then</dt>
                <dd>{rs(row.year_last)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
      <section className="panel">
        <h2>Costs turn {rows.filter((r) => r.gross > 0).length} small gains into losses</h2>
        <p className="hint">
          Points made by an average trade. Tax, charges and slippage take about 16 points each time. One point is worth ₹65 on a lot. For comparison, a coin flip every morning, tried once over the same days, made {signed(algos.coin)} points before costs. That is more than {rows.filter((r) => r.gross < algos.coin).length} of the {rows.length}.
        </p>
        <Costs rows={rows} />
        <Figures head={["Algo", "Trades a day", "Before costs", "After costs", "A year"]} rows={rows.map((r) => [r.name, r.per_day.toFixed(2), `${signed(r.gross)} points`, `${signed(r.net)} points`, rs(r.year)])} />
      </section>
    </>
  );
}
