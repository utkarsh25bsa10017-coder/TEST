import { clockAt } from "@/lib/format";
import { END } from "@/lib/day";

/** The time scale of a day's chart, in minutes since 9:15 am. The prices stand on the right. */
export function frame(W: number, from = 0, to = END) {
  const [L, R] = [1, 58];
  const x = (n: number) => L + ((W - L - R) * (n - from)) / Math.max(1, to - from);
  return { L, R, x, from, to, minute: (px: number) => Math.max(from + 1, Math.min(to, Math.round(from + ((px - L) / (W - L - R)) * (to - from)))) };
}

/** Upright lines and their times: every hour, or more often when the chart covers less. */
export function TimeAxis({ W, top, bottom, at, marks }: { W: number; top: number; bottom: number; at: ReturnType<typeof frame>; marks?: number[] }) {
  const { L, R, x, from, to } = at;
  const step = [5, 10, 15, 30, 60].find((s) => ((to - from) / s) * 58 < W - L - R) ?? 60;
  const first = (step - ((9 * 60 + 15) % step)) % step; // the day starts at 9:15, and the times are round
  const times = Array.from({ length: 400 / step }, (_, k) => first + k * step).filter((n) => n >= from && n <= to);
  // A word at the left edge moves in until all of it shows. If the next one then has no room, it is left out.
  const words = times.reduce<{ n: number; text: string; mid: number; end: number }[]>((done, n) => {
    const text = clockAt(n).replace(":00", "");
    const half = text.length * 3.2;
    const mid = Math.max(x(n), half);
    return mid - half < (done.at(-1)?.end ?? -9) + 4 ? done : [...done, { n, text, mid, end: mid + half }];
  }, []);
  return (
    <>
      {(marks ?? times).map((n) => (
        <line key={n} x1={x(n)} x2={x(n)} y1={top} y2={bottom} stroke="var(--line)" />
      ))}
      <line x1={L} x2={W - R} y1={bottom} y2={bottom} stroke="var(--mute)" />
      {words.map(({ n, text, mid }) => (
        <text key={n} x={mid} y={bottom + 17} textAnchor="middle">
          {text}
        </text>
      ))}
    </>
  );
}
