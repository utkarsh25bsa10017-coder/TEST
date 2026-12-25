"use client";

import { useRef, useState } from "react";
import { clock, longDate, rsRound, rsShort, rsSigned, signed } from "@/lib/format";
import { ist } from "@/lib/session";
import type { AlgoTrade, Evidence } from "@/lib/types";
import { Lines } from "./Lines";
import { useLive, useNow } from "./Live";

const sum = (t: AlgoTrade[] = []) => t.reduce((s, x) => s + x.net, 0);
const tone = (x: number) => (Math.round(x) > 0 ? "good" : Math.round(x) < 0 ? "bad" : undefined);

/** The ten algos on the live market. They start together with the firm. */
function Bench() {
  const { bench } = useLive();
  const now = useNow();
  const day = bench?.now ?? bench?.last;
  if (!bench || !day) return <p className="note">The ten algos also trade practice money live, next to the firm. Their results appear here once the bot has run for a session.</p>;
  const live = bench.now && bench.running && ist(now).day === bench.now.day;
  return (
    <>
      <p className="note">
        {longDate(day.day)}
        {bench.now ? `, ${live ? "" : "up to "}${clock(bench.now.at)}` : ""}
      </p>
      <table className="numbers">
        <thead>
          <tr>
            <th scope="col">Algo</th>
            <th scope="col">Trades</th>
            <th scope="col">That day</th>
            <th scope="col">Since the start</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(day.trades).map(([name, t]) => {
            const [own, all] = [sum(t), (bench.total[name]?.net ?? 0) + (bench.now ? sum(t) : 0)];
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>
                  {t.length}
                  {t.at(-1) && !t.at(-1)!.out ? ", one open" : ""}
                </td>
                <td className={tone(own)}>{rsSigned(own)}</td>
                <td className={tone(all)}>{rsSigned(all)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export function Algos({ algos }: { algos: Evidence["algos"] }) {
  const { rows, dates } = algos;
  const [name, setName] = useState(rows[0].name);
  const row = rows.find((r) => r.name === name)!;
  const chart = useRef<HTMLDivElement>(null);
  const choose = (x: string) => {
    setName(x);
    chart.current!.scrollIntoView({ block: "nearest" }); // on a phone the chart is below the table
  };
  return (
    <>
      <section>
        <h2>Test results</h2>
        <div className="board even">
          <table className="numbers pick">
            <thead>
              <tr>
                <th scope="col">Algo</th>
                <th scope="col">Trades a day</th>
                <th scope="col">Before costs</th>
                <th scope="col">After costs</th>
                <th scope="col">In all</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className={r.name === name ? "chosen" : undefined}>
                  <th scope="row">
                    <button type="button" aria-pressed={r.name === name} onClick={() => choose(r.name)}>
                      {r.name}
                    </button>
                  </th>
                  <td>{r.per_day.toFixed(1)}</td>
                  <td className={tone(r.gross)}>{signed(r.gross)}</td>
                  <td className={tone(r.net)}>{signed(r.net)}</td>
                  <td>{rsShort(r.line.at(-1)!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div ref={chart}>
            <h3>{row.name}</h3>
            <p>{row.about}</p>
            <Lines
              label={`Total result of ${name} over time, with the other nine algos behind it`}
              dates={dates}
              height={330}
              format={rsShort}
              tick={rsRound}
              lines={rows.map((r) => ({ id: r.name, name: r.name, colour: r.name === name ? "var(--firm)" : "var(--quiet)", values: r.line, quiet: r.name !== name }))}
            />
          </div>
        </div>
        <p className="note">
          Before and after costs: points made by an average trade. For comparison, a coin flip every morning made {signed(algos.coin)} points before costs, more than {rows.filter((r) => r.gross < algos.coin).length} of the ten.
        </p>
      </section>
      <section>
        <h2>Live results</h2>
        <Bench />
      </section>
    </>
  );
}
