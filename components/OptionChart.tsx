"use client";

import { useRef } from "react";
import { END } from "@/lib/day";
import { clockAt } from "@/lib/format";
import type { Story } from "@/lib/types";
import { frame, TimeAxis } from "./Axis";
import { Tip, usePointer } from "./Tip";
import { nice, useWidth } from "./useWidth";

/** The option's price each minute from the signal on. While it is held, the scale runs to 3:10 pm, when it is sold at the latest. */
export function OptionChart({ s }: { s: Story }) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const [H, T, B] = [170, 8, 24];
  const floor = H - B;
  const scale = frame(W, s.i, s.end === null ? END : s.i + s.track.length);
  const { L, R, x, minute } = scale;
  const paid = s.books.firm.p_in ?? s.books.copy.p_in ?? null;
  const all = paid === null ? s.track : [...s.track, paid];
  const pad = (Math.max(...all) - Math.min(...all) || 1) * 0.1;
  const [min, max] = [Math.min(...all) - pad, Math.max(...all) + pad];
  const y = (v: number) => T + ((floor - T) * (max - v)) / (max - min);
  const now = s.track.at(-1)!;
  const tag = y(now);
  const [at, on] = usePointer(box, minute);
  const value = at !== null ? s.track[at - s.i - 1] : undefined;
  return (
    <div className="chart" ref={box} style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Price of the option from ${clockAt(s.i)} on`} {...on}>
        <TimeAxis W={W} top={T} bottom={floor} at={scale} />
        {nice(min, max, 3).map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            {Math.abs(y(v) - tag) > 14 && (paid === null || Math.abs(y(v) - y(paid)) > 12) && (
              <text x={W - R + 7} y={y(v) + 4}>
                ₹{v}
              </text>
            )}
          </g>
        ))}
        {paid !== null && (
          <>
            <line x1={L} x2={W - R} y1={y(paid)} y2={y(paid)} stroke="var(--firm)" strokeDasharray="3 3" />
            {Math.abs(y(paid) - tag) > 14 && (
              <text className="mark" x={W - R + 7} y={y(paid) + 4}>
                ₹{paid.toFixed(1)}
              </text>
            )}
          </>
        )}
        <path d={s.track.map((v, k) => `${k ? "L" : "M"}${x(s.i + k + 1).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x={W - R + 1} y={tag - 10} width={R - 1} height="20" fill="var(--ink)" />
        <text className="tag" x={W - R + 7} y={tag + 4}>
          ₹{now.toFixed(1)}
        </text>
        {value !== undefined && (
          <>
            <line x1={x(at!)} x2={x(at!)} y1={T} y2={floor} stroke="var(--soft)" />
            <circle cx={x(at!)} cy={y(value)} r="3.5" fill="var(--ink)" />
          </>
        )}
        <rect x={L} y={T} width={W - L - R} height={floor - T} fill="transparent" />
      </svg>
      {value !== undefined && (
        <Tip x={x(at!)} top={T + 4} width={W - R}>
          <strong>{clockAt(at!)}</strong> ₹{value.toFixed(1)}
        </Tip>
      )}
    </div>
  );
}
