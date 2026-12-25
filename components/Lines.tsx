"use client";

import { useRef, useState } from "react";
import { date } from "@/lib/format";
import { nice, useWidth } from "./useWidth";

export type Line = { id: string; name: string; colour: string; values: number[]; /** Drawn in the background. */ quiet?: boolean };
type Props = {
  label: string;
  dates: string[];
  lines: Line[];
  format: (x: number) => string;
  /** For the axis, if it should be shorter. */
  tick?: (x: number) => string;
  /** Equal steps mean equal percentage changes. Every value must be above zero. */
  log?: [number, number];
  height?: number;
  /** A level worth marking, such as the starting money. */
  mark?: { value: number; name: string };
};

/** Lines over time with one shared scale and a readout that follows the pointer. */
export function Lines({ label, dates, lines, format, tick = format, log, height = 300, mark }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const [at, setAt] = useState<number | null>(null);
  const small = W < 600;
  const H = small ? Math.min(height, 260) : height;
  const [L, R, T, B] = [small ? 62 : 74, 10, 10, 24];
  const all = lines.flatMap((x) => x.values).concat(mark ? [mark.value] : []);
  const [lo, hi] = log ?? [Math.min(...all), Math.max(...all)];
  const pad = log ? 0 : (hi - lo || 1) * 0.06;
  const f = (v: number) => (log ? Math.log10(Math.max(v, log[0])) : v);
  const [a, b] = [f(lo) - pad, f(hi) + pad];
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, dates.length - 1);
  const y = (v: number) => T + (H - T - B) * (1 - (f(v) - a) / (b - a));
  const ticks = log ? Array.from({ length: Math.round(Math.log10(hi / lo)) + 1 }, (_, k) => lo * 10 ** k) : nice(lo - pad, hi + pad, small ? 4 : 5);
  const years = dates.map((d, i) => ({ i, year: d.slice(0, 4) })).filter((d, k, v) => !k || v[k - 1].year !== d.year);
  const path = (v: number[]) => v.map((q, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(q).toFixed(1)}`).join("");
  const named = lines.filter((l) => !l.quiet);
  const tail = named.flatMap((l) => l.values.slice(-Math.ceil(l.values.length / 8)));
  const over = mark ? tail.filter((v) => v > mark.value).length > tail.length / 2 : false; // the mark's name goes to the emptier side
  const find = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(dates.length - 1, Math.round(((e.clientX - r.left - L) / (W - L - R)) * (dates.length - 1)))));
  };
  const off = () => setAt(null);
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} onPointerMove={find} onPointerDown={find} onPointerLeave={off} onPointerCancel={off}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">
              {tick(v)}
            </text>
          </g>
        ))}
        {years.map(({ i, year }, k) => {
          const room = (years[k + 1] ? x(years[k + 1].i) : W - R) - x(i) > 34;
          return (
            <g key={year}>
              {i > 0 && <line x1={x(i)} x2={x(i)} y1={H - B} y2={H - B + 5} stroke="var(--soft)" />}
              {room && (
                <text x={x(i) + (i ? 4 : 0)} y={H - 6}>
                  {year}
                </text>
              )}
            </g>
          );
        })}
        {mark && (
          <>
            <line x1={L} x2={W - R} y1={y(mark.value)} y2={y(mark.value)} stroke="var(--soft)" strokeWidth="1.5" />
            <text className="name" x={W - R} y={y(mark.value) + (over ? 17 : -7)} textAnchor="end">
              {mark.name}
            </text>
          </>
        )}
        {[...lines].sort((p, q) => Number(q.quiet ?? false) - Number(p.quiet ?? false)).map((l) => (
          <path key={l.id} d={path(l.values)} fill="none" stroke={l.colour} strokeWidth={l.quiet ? 1.25 : 2} strokeLinejoin="round" />
        ))}
        {at !== null && (
          <g>
            <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--soft)" />
            {named.map((l) => (
              <circle key={l.id} cx={x(at)} cy={y(l.values[at])} r="4.5" fill={l.colour} stroke="var(--note)" strokeWidth="2" />
            ))}
          </g>
        )}
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
      </svg>
      {at !== null && (
        <div className="tip" style={x(at) > W * 0.55 ? { right: W - x(at) + 12, top: T } : { left: x(at) + 12, top: T }}>
          <strong>{date(dates[at])}</strong>
          <dl>
            {named.map((l) => (
              <div key={l.id}>
                <dt>
                  {named.length > 1 && <i className="key" style={{ background: l.colour }} />}
                  {l.name}
                </dt>
                <dd>{format(l.values[at])}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
