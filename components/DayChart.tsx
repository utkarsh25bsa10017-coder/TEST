"use client";

import { useId, useRef } from "react";
import { BOOK_IDS, CHECKS, END, levelOf } from "@/lib/day";
import { clock, clockAt, minuteOf, pctSigned, whole } from "@/lib/format";
import type { BookId, Path, Signal } from "@/lib/types";
import { frame, TimeAxis } from "./Axis";
import { Tip, usePointer } from "./Tip";
import { nice, useWidth } from "./useWidth";

const COLOUR: Record<BookId, string> = { firm: "var(--firm)", copy: "var(--copy)", chase: "var(--copy)" };
/** The account whose trade is drawn: the firm's own if it traded, otherwise one without AI. */
const drawn = (s: Signal): BookId | null => BOOK_IDS.find((k) => s.books[k].in) ?? null;

/** The SENSEX minute by minute against its usual range. The upright lines are the checks at which a trade can start. */
export function DayChart({ path, signals = [], label }: { path: Path; signals?: Signal[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const clip = useId();
  const { c, lo, hi, open } = path;
  const small = W < 560;
  const n = c.length;
  const [H, T, B] = [small ? 250 : n ? 390 : 320, 8, 24];
  const floor = H - B;
  const scale = frame(W);
  const { L, R, x, minute } = scale;

  const [low, high] = [Math.min(...lo, ...c), Math.max(...hi, ...c)];
  const pad = (high - low) * 0.06;
  const [min, max] = [low - pad, high + pad];
  const y = (v: number) => T + ((floor - T) * (max - v)) / (max - min);
  const line = (v: number[], from = 1, to = v.length) => {
    let d = "";
    for (let k = Math.max(1, from); k <= Math.min(to, v.length); k++) d += `${d ? "L" : "M"}${x(k).toFixed(1)} ${y(v[k - 1]).toFixed(1)}`;
    return d;
  };
  const band = `${line(hi)}${[...lo.keys()].reverse().map((k) => `L${x(k + 1).toFixed(1)} ${y(lo[k]).toFixed(1)}`).join("")}Z`;
  // Index levels when the open is known, otherwise distances from it.
  const ticks = open ? nice(levelOf(path, min), levelOf(path, max), 5).map((v) => ({ v: (v / open - 1) * 1e5, text: whole(v) })) : nice(min, max, 5).map((v) => ({ v, text: v ? pctSigned(v / 1e5, 1) : "Open" }));
  const say = (v: number) => (open ? whole(levelOf(path, v)) : pctSigned(v / 1e5, 2));
  const tag = n ? y(c[n - 1]) : 0;

  const trades = signals.flatMap((s) => {
    const who = drawn(s);
    return who ? [{ s, who, from: minuteOf(s.books[who].in!), to: s.books[who].out ? minuteOf(s.books[who].out!) : n }] : [];
  });
  /** The height at which a word beside minute `k` stays clear of the line. */
  const clear = (k: number, wide: number, under: boolean, left: boolean) => {
    const minutes = (wide * END) / (W - L - R);
    const near = c.slice(Math.max(0, Math.floor(left ? k - minutes : k) - 2), Math.ceil(left ? k : k + minutes) + 2).map(y);
    return under ? Math.min(floor - 4, Math.max(...near) + 18) : Math.max(T + 12, Math.min(...near) - 10);
  };

  /** The word at the opening level goes to the first corner that the line leaves free. */
  const named = n ? "Open" : "Open, if unchanged";
  const wide = (named.length * 6.4 * END) / (W - L - R);
  const corner = [0, END - wide - 3].flatMap((k) => [-6, 15].map((dy) => ({ k, dy, room: Math.min(99, ...c.slice(Math.max(0, Math.floor(k)), Math.ceil(k + wide) + 4).map((v) => Math.abs(y(v) - y(0) - dy + 4))) })));
  const spot = corner.find((p) => p.room > 12) ?? corner.reduce((p, q) => (q.room > p.room ? q : p));

  const [at, on] = usePointer(box, minute);
  const value = at !== null && at <= n ? c[at - 1] : null;
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} {...on}>
        <clipPath id={clip}>
          <rect x={L} y={T} width={W - L - R} height={floor - T} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d={band} fill="var(--band)" />
        </g>
        <TimeAxis W={W} top={T} bottom={floor} at={scale} marks={CHECKS} />
        {ticks.map(({ v, text }) => (
          <g key={text}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            {(!n || Math.abs(y(v) - tag) > 14) && (
              <text x={W - R + 7} y={y(v) + 4}>
                {text}
              </text>
            )}
          </g>
        ))}
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--mute)" strokeDasharray="3 3" />
        <text className="name" x={spot.k ? W - R - 5 : L + 6} y={y(0) + spot.dy} textAnchor={spot.k ? "end" : "start"}>
          {named}
        </text>
        <g clipPath={`url(#${clip})`}>
          <path d={line(c)} fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
          {trades.map(({ s, who, from, to }) => (
            <path key={s.id} d={line(c, from, to)} fill="none" stroke={COLOUR[who]} strokeWidth="3" strokeLinejoin="round" />
          ))}
        </g>
        {trades.map(({ s, who, from, to }) => {
          const b = s.books[who];
          const [p, q] = [Math.min(from, n), Math.min(to, n)];
          return (
            <g key={s.id}>
              <circle cx={x(p)} cy={y(c[p - 1])} r="4" fill={COLOUR[who]} />
              {!small && (
                <text className="name" x={x(p) - 4} y={clear(p, 100, s.side < 0, false)}>
                  Bought {clock(b.in!)}
                  {who !== "firm" && " (no AI)"}
                </text>
              )}
              {b.out && <circle cx={x(q)} cy={y(c[q - 1])} r="3.5" fill="var(--paper)" stroke={COLOUR[who]} strokeWidth="2" />}
              {b.out && !small && (
                <text className="name" x={x(q) + 4} y={clear(q, 90, s.side > 0, true)} textAnchor="end">
                  Sold {clock(b.out)}
                </text>
              )}
            </g>
          );
        })}
        {n > 0 && (
          <>
            <rect x={W - R + 1} y={tag - 10} width={R - 1} height="20" fill="var(--ink)" />
            <text className="tag" x={W - R + 7} y={tag + 4}>
              {say(c[n - 1])}
            </text>
          </>
        )}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={floor} stroke="var(--soft)" />}
        {value !== null && <circle cx={x(at!)} cy={y(value)} r="3.5" fill="var(--ink)" />}
        <rect x={L} y={T} width={W - L - R} height={floor - T} fill="transparent" />
      </svg>
      {at !== null && (
        <Tip x={x(at)} top={T + 4} width={W - R}>
          <strong>{clockAt(at)}</strong>
          <dl>
            {value !== null && (
              <div>
                <dt>SENSEX</dt>
                <dd>{say(value)}</dd>
              </div>
            )}
            <div>
              <dt>Range</dt>
              <dd>
                {say(lo[at - 1])} to {say(hi[at - 1])}
              </dd>
            </div>
          </dl>
        </Tip>
      )}
    </div>
  );
}
