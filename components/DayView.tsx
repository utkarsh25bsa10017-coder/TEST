"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { answersAt, cutShort, END, headlines, heardAt, moments, phase, playback, tell, type Spot, type Told } from "@/lib/day";
import { clock, clockAt, sentence } from "@/lib/format";
import type { Account, Answers, BookId, Day, Now } from "@/lib/types";
import { DayChart } from "./DayChart";
import { Meeting } from "./Meeting";
import { Notes } from "./Notes";

/** The replay starts at 10:30 am, half an hour before the first check. */
const START = 75;
/** True once the day has played by itself, or once someone has taken the controls. */
let played = false;

type Props = {
  day: Day;
  accounts: Record<BookId, Account>;
  chase: number;
  /** Given while the firm is running: what it is doing now, and the answers of a meeting that is still on. */
  live?: { now: Now | null; heard: Answers };
  /** Play the day once, when its chart comes into view. */
  autoplay?: boolean;
  children?: React.ReactNode;
};

function Headline({ title, text, ghost = false }: Told & { ghost?: boolean }) {
  return (
    <div className={ghost ? "ghost" : undefined} aria-hidden={ghost || undefined}>
      {ghost ? <p className="h1">{title}</p> : <h1>{title}</h1>}
      {text.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </div>
  );
}

/** One day: what the firm was doing at the chosen minute, the three accounts, the chart and the meeting. */
export function DayView({ day, accounts, chase, live, autoplay = false, children }: Props) {
  const top = Math.min(day.path!.c.length, END);
  const [spot, setSpot] = useState<Spot | null>(null); // null is the newest minute
  const [playing, setPlaying] = useState(false);
  const film = useRef({ from: START, ms: 0 }); // the minute at which the playback began, and how long it has run
  const panel = useRef<HTMLElement>(null);

  const n = Math.min(spot?.n ?? top, top);
  const latest = Boolean(live) && spot === null;

  useEffect(() => {
    if (!autoplay || played || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let soon: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (played) return;
      played = true;
      setPlaying(true);
    };
    const eye = new IntersectionObserver(
      ([x]) => {
        clearTimeout(soon);
        if (x.isIntersecting) soon = setTimeout(start, 600);
      },
      { threshold: 0.75 },
    );
    eye.observe(panel.current!.querySelector(".chart")!);
    return () => {
      clearTimeout(soon);
      eye.disconnect();
    };
  }, [autoplay]);

  useEffect(() => {
    if (!playing) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function tick(t) {
      const f = film.current;
      f.ms += Math.max(0, Math.min(100, t - before)); // a tab in the background draws nothing, and the day waits for it
      before = t;
      const x = playback(day, f.from, f.ms, top);
      if (x.n >= top) {
        setSpot(null);
        setPlaying(false);
        return;
      }
      setSpot((old) => (old?.n === x.n && old.heard === x.heard ? old : x));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, day, top]);

  const go = (k: number | null) => {
    played = true;
    setPlaying(false);
    if (k === null || k >= top) return setSpot(null);
    const from = Math.max(1, k);
    const s = day.signals.findLast((x) => x.meeting && x.i <= from);
    film.current = { from, ms: 0 };
    setSpot({ n: from, heard: s ? heardAt(s, from) : 0 });
  };
  const play = () => {
    played = true;
    if (!playing && n >= top) film.current = { from: top > START + 30 ? START : 1, ms: 0 };
    setPlaying(!playing);
  };

  const told = !live && spot === null && top < END ? cutShort(day, n) : tell(day, n, latest ? { now: live!.now } : undefined);
  // Hidden copies of everything it will say hold the headline's height, so that the chart stays put while the day plays.
  const hold = autoplay || playing || spot !== null;
  const ghosts = useMemo(() => (hold ? headlines(day, top) : []), [hold, day, top]);
  const s = day.signals.findLast((x) => x.i <= n && (x.meeting || (latest && phase(x, n, "firm", true) === "deciding")));
  const ahead = !s && !latest && day.signals.some((x) => x.meeting); // the page keeps its length until the meeting comes
  const deciding = s ? phase(s, n, "firm", latest) === "deciding" : false;
  const answers = !s ? {} : latest && deciding ? live!.heard : answersAt(s, latest ? 5 : (spot?.heard ?? 5));

  return (
    <>
      <section className="lead stacked" aria-live={playing ? "off" : "polite"}>
        <Headline {...told} />
        {ghosts.map((x) => (
          <Headline key={[x.title, ...x.text].join()} ghost {...x} />
        ))}
      </section>
      <Notes accounts={accounts} day={day} n={n} latest={latest} chase={chase} />
      <section className="panel" ref={panel}>
        <h2>{live ? "The SENSEX today" : "The SENSEX that day"}</h2>
        <p className="hint">The line is the SENSEX, as a distance from its open. The shaded area is its usual range for that time of day. A trade starts when the line has just left that range at a half-hour check from 11:00 am to 2:00 pm.</p>
        <DayChart day={day} n={n} top={top} onPick={go} blind={playing} title={told.title} />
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
      {(s || ahead) && (
        <section className="panel">
          <h2>{!s ? "No meeting yet" : deciding ? `The ${clock(s.at)} meeting is on` : `The ${clock(s.at)} meeting`}</h2>
          {s?.meeting?.failed && !deciding && <p>{sentence(s.meeting.failed)}</p>}
          <Meeting
            key={s?.id}
            answers={answers}
            stage={ahead ? "ahead" : deciding ? "on" : "over"}
            silence={ahead ? "The AI seats meet when the rule wants to trade." : !deciding ? "No seat answered." : latest ? "The first answers take about half a minute." : playing ? "" : "Press Play to hear them one by one."}
          />
          {s && !deciding && (
            <p>
              <Link className="quiet" href={`/trades#${s.id}`}>
                Read the whole story of this trade
              </Link>
            </p>
          )}
        </section>
      )}
      {children}
    </>
  );
}
