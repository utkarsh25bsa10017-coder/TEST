"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { answersAt, cutShort, END, heardAt, moments, phase, playback, tell, type Spot } from "@/lib/day";
import { clock, clockAt, sentence } from "@/lib/format";
import type { Account, Answers, BookId, Day, Now } from "@/lib/types";
import { DayChart } from "./DayChart";
import { Meeting } from "./Meeting";
import { Notes } from "./Notes";

/** The replay starts at 10:30 am, half an hour before the first check. */
const START = 75;
let played = false;

type Props = {
  day: Day;
  accounts: Record<BookId, Account>;
  chase: number;
  /** Given while the firm is running: what it is doing now, and the answers of a meeting that is still on. */
  live?: { now: Now | null; heard: Answers };
  /** Play the day once when the page opens. */
  autoplay?: boolean;
  children?: React.ReactNode;
};

/** One day: what the firm was doing at the chosen minute, the three accounts, the chart and the meeting. */
export function DayView({ day, accounts, chase, live, autoplay = false, children }: Props) {
  const top = Math.min(day.path!.c.length, END);
  const [spot, setSpot] = useState<Spot | null>(() => (autoplay && !played ? { n: START, heard: 0 } : null)); // null is the newest minute
  const [playing, setPlaying] = useState(false);
  const from = useRef(START);

  const n = Math.min(spot?.n ?? top, top);
  const latest = Boolean(live) && spot === null;

  useEffect(() => {
    if (!autoplay || played) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(
      () => {
        played = true;
        if (still) setSpot(null);
        else setPlaying(true);
      },
      still ? 0 : 900,
    );
    return () => clearTimeout(t);
  }, [autoplay]);

  useEffect(() => {
    if (!playing) return;
    const began = performance.now();
    let last = from.current;
    let frame = requestAnimationFrame(function tick(t) {
      const x = playback(day, from.current, Math.max(0, t - began), top);
      last = x.n;
      if (x.n >= top) {
        setSpot(null);
        setPlaying(false);
        return;
      }
      setSpot((old) => (old?.n === x.n && old.heard === x.heard ? old : x));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      from.current = last; // someone who looks at another page finds the day where they left it
    };
  }, [playing, day, top]);

  const go = (k: number | null) => {
    setPlaying(false);
    const s = k === null ? null : day.signals.findLast((x) => x.i <= k);
    setSpot(k === null || k >= top ? null : { n: Math.max(1, k), heard: s ? heardAt(s, k) : 0 });
  };
  const play = () => {
    if (playing) return setPlaying(false);
    from.current = n < top ? n : top > START + 30 ? START : 1;
    setPlaying(true);
  };

  const { title, text } = !live && spot === null && top < END ? cutShort(day, n) : tell(day, n, latest ? { now: live!.now } : undefined);
  const s = day.signals.findLast((x) => x.i <= n && (x.meeting || (latest && phase(x, n, "firm", true) === "deciding")));
  const deciding = s ? phase(s, n, "firm", latest) === "deciding" : false;
  const answers = !s ? null : latest && deciding ? live!.heard : answersAt(s, latest ? 5 : playing ? (spot?.heard ?? 5) : heardAt(s, n));

  return (
    <>
      <section className="lead" aria-live={playing ? "off" : "polite"}>
        <h1>{title}</h1>
        {text.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </section>
      <Notes accounts={accounts} day={day} n={n} latest={latest} chase={chase} />
      <section className="panel">
        <h2>{live ? "The SENSEX today" : "The SENSEX that day"}</h2>
        <p className="hint">The line is the SENSEX, as a distance from its open. The shaded area is its usual range for that time of day. A trade starts when the line has just left that range at a half-hour check from 11:00 am to 2:00 pm.</p>
        <DayChart day={day} n={n} top={top} onPick={go} blind={playing} title={title} />
        <div className="controls">
          <button type="button" className="play" onClick={play}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d={playing ? "M3 2h3.5v12H3zM9.5 2H13v12H9.5z" : "M3.5 1.8v12.4L14 8z"} fill="currentColor" />
            </svg>
            {playing ? "Pause" : n >= top ? "Play the day" : "Play"}
          </button>
          {moments(day)
            .filter((m) => m.n <= top)
            .map((m) => (
              <button type="button" key={`${m.n}${m.label}`} aria-pressed={!playing && spot?.n === m.n} onClick={() => go(m.n)}>
                {m.label}
              </button>
            ))}
          <button type="button" aria-pressed={!playing && spot === null} onClick={() => go(null)}>
            {live ? "Now" : `End, ${clockAt(top)}`}
          </button>
        </div>
      </section>
      {s && answers && (
        <section className="panel">
          <h2>{deciding ? `The ${clock(s.at)} meeting is on` : `The ${clock(s.at)} meeting`}</h2>
          {s.meeting?.failed && !deciding && <p>{sentence(s.meeting.failed)}</p>}
          <Meeting key={s.id} answers={answers} running={deciding} />
          {!deciding && (
            <p>
              <Link href={`/trades#${s.id}`}>Read the whole story of this trade</Link>
            </p>
          )}
        </section>
      )}
      {children}
    </>
  );
}
