"use client";

import { useId, useRef, useState } from "react";
import { BOOK_IDS, CHECKS, optionOf, priceAt } from "@/lib/day";
import { clock, clockAt, longDate, minuteOf, pctSigned, whole } from "@/lib/format";
import type { BookId, Day, Story } from "@/lib/types";
import { nice, useWidth } from "./useWidth";

const HOURS: [number, string][] = [
  [45, "10 am"],
  [105, "11 am"],
  [165, "12 pm"],
  [225, "1 pm"],
  [285, "2 pm"],
  [345, "3 pm"],
];
const COLOUR: Record<BookId, string> = { firm: "var(--firm)", copy: "var(--copy)", chase: "var(--chase)" };
/** The account whose trade is drawn: the firm's own if it traded, otherwise the copy's. */
const drawn = (s: Story): BookId | null => BOOK_IDS.find((k) => s.books[k].state === "open" || s.books[k].state === "closed") ?? null;

type Props = {
  day: Day;
  /** The minute being looked at, and the newest one there is. */
  n: number;
  top: number;
  /** Given when the minute can be chosen: adds the time slider. */
  onPick?: (n: number) => void;
  /** What was going on at minute `n`, for the slider's spoken value. */
  title?: string;
  /** Hide what comes after `n`, while the day is played back. */
  blind?: boolean;
};

/** The SENSEX minute by minute against its usual range for that time of day. */
export function DayChart({ day, n, top, onPick, title = "", blind = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const [over, setOver] = useState<number | null>(null);
  const clip = useId();
  const { c, lo, hi, open } = day.path!;
  const total = lo.length;
  const small = W < 600;
  const H = small ? 290 : 380;
  const [L, R, T, B, LANE] = [small ? 46 : 58, small ? 8 : 14, 28, 26, 24];
  const floor = H - B - LANE;

  const [cLo, cHi] = [Math.min(...c), Math.max(...c)];
  const [bandLo, bandHi] = [Math.min(...lo), Math.max(...hi)];
  const room = ((Math.max(bandHi, cHi) - Math.min(bandLo, cLo)) * 30) / (floor - T); // for a label above or below the line
  const [min, max] = [Math.min(bandLo, cLo - room), Math.max(bandHi, cHi + room)];
  const x = (k: number) => L + ((W - L - R) * k) / total;
  const y = (v: number) => T + ((floor - T) * (max - v)) / (max - min);
  const line = (v: number[], from: number, to: number) => {
    let d = "";
    for (let k = Math.max(1, from); k <= Math.min(to, v.length); k++) d += `${d ? "L" : "M"}${x(k).toFixed(1)} ${y(v[k - 1]).toFixed(1)}`;
    return d;
  };
  const band = `${line(hi, 1, total)}${[...lo.keys()].reverse().map((k) => `L${x(k + 1).toFixed(1)} ${y(lo[k]).toFixed(1)}`).join("")}Z`;
  const held = day.signals
    .filter((s) => s.i <= n)
    .map((s) => ({ s, who: drawn(s) }))
    .filter((t): t is { s: Story; who: BookId } => t.who !== null)
    .map(({ s, who }) => ({ s, who, from: minuteOf(s.books[who].in!), to: s.books[who].out ? minuteOf(s.books[who].out!) : c.length }));

  // The name of the band goes where the line is not.
  const late = c.slice(Math.floor(total * 0.6));
  const middle = (k: number) => (lo[k] + hi[k]) / 2;
  const spot = Math.floor(total * 0.8);
  const highUp = (late.length ? late.reduce((a, b) => a + b, 0) / late.length : 0) > middle(spot);
  const labelY = highUp ? y(lo[spot]) - 12 : y(hi[spot]) + 20;

  /** The height at which a label beside minute `k` stays clear of the line. */
  const clear = (k: number, wide: number, under: boolean, left: boolean) => {
    const minutes = (wide * total) / (W - L - R);
    const near = c.slice(Math.max(0, Math.floor(left ? k - minutes : k) - 2), Math.min(n, Math.ceil(left ? k : k + minutes) + 2)).map(y);
    return under ? Math.max(...near) + 20 : Math.min(...near) - 11;
  };

  const find = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return Math.max(1, Math.min(top, Math.round(((e.clientX - r.left - L) / (W - L - R)) * total)));
  };
  const at = onPick && over === n ? null : over; // the chosen minute is already described on the page
  const pill = Math.max(L + 34, Math.min(W - R - 34, x(n)));
  const tipLeft = at !== null && x(at) > W * 0.6;

  const others = held.some((h) => h.who !== "firm");
  return (
    <>
    {held.length > 0 && (
      <p className="legend">
        {held.some((h) => h.who === "firm") && (
          <span>
            <i className="key firm" />
            The firm holds an option
          </span>
        )}
        {others && (
          <span>
            <i className="key copy" />
            Only the accounts without AI hold one
          </span>
        )}
      </p>
    )}
    <div className="chart" ref={box} style={{ height: H }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label={`The SENSEX on ${longDate(day.date)} against its usual range for each minute, up to ${clockAt(n)}`}
        onPointerMove={(e) => {
          setOver(find(e));
          if (e.buttons && onPick) onPick(find(e));
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
          onPick?.(find(e));
        }}
        onPointerLeave={() => setOver(null)}
        onPointerUp={(e) => e.pointerType !== "mouse" && setOver(null)}
        onPointerCancel={() => setOver(null)}
      >
        <clipPath id={clip}>
          <rect x={L} y={T - 8} width={W - L - R} height={floor - T + 8} />
        </clipPath>
        {nice(min, max, small ? 4 : 5).map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v ? "var(--line)" : "var(--soft)"} strokeWidth="1" />
            {y(v) < floor - 8 && (
              <text x={L - 8} y={y(v) + 4} textAnchor="end">
                {v ? pctSigned(v / 1e5, Math.abs(v * 10) % 1000 ? (Math.abs(v) % 100 ? 2 : 1) : 1) : "Open"}
              </text>
            )}
          </g>
        ))}
        <path d={band} fill="var(--band)" />
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--soft)" strokeWidth="1" opacity=".55" />
        <text className="name inband" x={x(spot)} y={labelY} textAnchor="middle">
          Usual range
        </text>
        <g clipPath={`url(#${clip})`}>
          {!blind && n < c.length && <path d={line(c, n, c.length)} fill="none" stroke="var(--ink)" strokeWidth="1.5" opacity=".22" />}
          <path d={line(c, 1, n)} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {held.map(({ s, who, from, to }) => (
            <path key={s.id} d={line(c, from, Math.min(to, n))} fill="none" stroke={COLOUR[who]} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </g>
        {held.map(({ s, who, from, to }) => {
          const down = s.side < 0;
          const [a, b] = [Math.min(from, c.length), Math.min(to, c.length)];
          return (
            <g key={s.id}>
              {n >= from && <circle cx={x(a)} cy={y(c[a - 1])} r="5" fill={COLOUR[who]} stroke="var(--note)" strokeWidth="2" />}
              {n >= from && !small && (
                <text className="mark" x={x(a) - 4} y={clear(a, 100, down, false)}>
                  {`Bought ${clock(s.books[who].in!)}`}
                </text>
              )}
              {s.books[who].out && n >= to && <circle cx={x(b)} cy={y(c[b - 1])} r="4.5" fill="var(--note)" stroke={COLOUR[who]} strokeWidth="2.5" />}
              {s.books[who].out && n >= to && !small && (
                <text className="mark" x={x(b) + 4} y={clear(b, 84, !down, true)} textAnchor="end">
                  {`Sold ${clock(s.books[who].out!)}`}
                </text>
              )}
            </g>
          );
        })}

        <line x1={L} x2={W - R} y1={floor} y2={floor} stroke="var(--line)" />
        <text x={L - 8} y={floor + 16} textAnchor="end">
          Checks
        </text>
        {CHECKS.map((k) => {
          const hit = day.signals.some((s) => s.i === k) && n >= k;
          return hit ? (
            <path key={k} d={`M${x(k)} ${floor + 5}l7 7l-7 7l-7 -7Z`} fill="var(--ink)" />
          ) : (
            <circle key={k} cx={x(k)} cy={floor + 12} r={n >= k ? 4 : 2.5} fill={n >= k ? "none" : "var(--soft)"} stroke="var(--soft)" strokeWidth={n >= k ? 1.5 : 0} />
          );
        })}
        <line x1={L} x2={W - R} y1={floor + LANE} y2={floor + LANE} stroke="var(--line)" />
        {HOURS.map(([k, label]) => (
          <text key={k} x={x(k)} y={H - 6} textAnchor="middle">
            {label}
          </text>
        ))}

        {onPick && (
          <>
            <line x1={x(n)} x2={x(n)} y1={T - 6} y2={floor + LANE} stroke="var(--ink)" strokeWidth="1" />
            <circle cx={x(n)} cy={y(c[n - 1])} r="4.5" fill="var(--ink)" stroke="var(--note)" strokeWidth="2" />
            <rect x={pill - 34} y="1" width="68" height="21" rx="4" fill="var(--ink)" />
            <text className="pill" x={pill} y="16" textAnchor="middle">
              {clockAt(n)}
            </text>
          </>
        )}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={floor} stroke="var(--soft)" strokeWidth="1" />}
        <rect x={L} y={T} width={W - L - R} height={floor + LANE - T} fill="transparent" />
      </svg>
      {at !== null && (!blind || at <= n) && (
        <div className="tip" style={tipLeft ? { right: W - x(at) + 12, top: T + 6 } : { left: x(at) + 12, top: T + 6 }}>
          <strong>{clockAt(at)}</strong>
          <dl>
            <dt>SENSEX</dt>
            <dd>
              {pctSigned(c[at - 1] / 1e5, 2)}
              {open ? `, ${whole(open * (1 + c[at - 1] / 1e5))}` : ""}
            </dd>
            <dt>Usual range</dt>
            <dd>
              {pctSigned(lo[at - 1] / 1e5, 2)} to {pctSigned(hi[at - 1] / 1e5, 2)}
            </dd>
            {held
              .filter((h) => at > h.from && at <= h.to)
              .map(({ s, who }) => ({ s, price: priceAt(s, at, false, s.books[who].in) }))
              .filter((h) => h.price !== null)
              .map(({ s, price }) => (
                <div key={s.id}>
                  <dt>The {optionOf(s)}</dt>
                  <dd>{`₹${price!.toFixed(1)}`}</dd>
                </div>
              ))}
          </dl>
        </div>
      )}
    </div>
    {onPick && (
      <input
        className="time"
        type="range"
        min={0}
        max={total}
        value={n}
        aria-label="Time of day"
        aria-valuetext={`${clockAt(n)}. ${title}`}
        style={{ marginLeft: L - 11, width: W - L - R + 22 }}
        onChange={(e) => onPick(Math.max(1, Math.min(top, Number(e.target.value))))}
      />
    )}
    </>
  );
}
