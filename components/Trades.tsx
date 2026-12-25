"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BOOK_IDS, BOOKS, nameOf, outcome } from "@/lib/day";
import { clock, count, date, pctSigned, rs, shortDay } from "@/lib/format";
import { upcoming } from "@/lib/session";
import type { BookId, Facts, Rehearsal, Signal, Story } from "@/lib/types";
import { Lines } from "./Lines";
import { useLive, useNow } from "./Live";
import { Trade } from "./Trade";

const COLOUR: Record<BookId, string> = { firm: "var(--firm)", copy: "var(--copy)", chase: "var(--chase)" };

function hash(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return ""; // not a trade's name
  }
}
const listen = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

/** The whole story of a live signal. Those of the last day are already here; older ones are fetched. */
function useStory(row: Signal | undefined, here: Story | undefined): Story | "loading" | "gone" | undefined {
  const need = row && !here ? row.id : null;
  const [got, setGot] = useState<{ id: string; story: Story | "gone" } | null>(null);
  useEffect(() => {
    if (!need) return;
    const stop = new AbortController();
    fetch(`/api/signal/${need}`, { signal: AbortSignal.any([stop.signal, AbortSignal.timeout(15_000)]) })
      .then((r) => (r.ok ? (r.json() as Promise<Story>) : Promise.reject(new Error(String(r.status)))))
      .then((story) => setGot({ id: need, story }))
      .catch(() => !stop.signal.aborted && setGot({ id: need, story: "gone" }));
    return () => stop.abort();
  }, [need]);
  return here ?? (need ? (got?.id === need ? got.story : "loading") : undefined);
}

function Signals({ rows, chosen, choose }: { rows: Signal[]; chosen?: string; choose: (e: React.MouseEvent, id: string) => void }) {
  return (
    <table className="numbers signals">
      <thead>
        <tr>
          <th scope="col">Signal</th>
          <th scope="col">Option</th>
          {BOOK_IDS.map((k) => (
            <th key={k} scope="col">
              {k === "copy" ? "No AI" : BOOKS[k]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.id} className={s.id === chosen ? "chosen" : undefined}>
            <th scope="row">
              <a href={`#${s.id}`} aria-current={s.id === chosen ? "true" : undefined} onClick={(e) => choose(e, s.id)}>
                {date(s.day).slice(0, -5)}, {clock(s.at)}
              </a>
            </th>
            <td>{nameOf(s)}</td>
            {BOOK_IDS.map((k) => (
              <td key={k} className={s.books[k].net ? (s.books[k].net! > 0 ? "good" : "bad") : undefined}>
                {outcome(s.books[k])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Trades({ rehearsal, facts }: { rehearsal: Rehearsal; facts: Facts }) {
  const { firm } = useLive();
  const now = useNow();
  const panel = useRef<HTMLDivElement>(null);
  const wanted = useSyncExternalStore(listen, hash, () => "");
  const [live, run] = [[...firm.signals].reverse(), [...rehearsal.signals].reverse()];
  const row = [...live, ...run].find((s) => s.id === wanted) ?? live[0] ?? run[0];
  const day = [firm.day, rehearsal.day].find((d) => d?.signals.some((s) => s.id === row.id));
  const here = day?.signals.find((s) => s.id === row.id);
  const story = useStory(row, here && { ...here, path: day!.path });
  const { line } = firm.accounts.firm;
  const choose = (e: React.MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opens another tab or window
    e.preventDefault();
    window.history.pushState(null, "", `#${id}`); // Next adds its own notes to this entry, which the Back button needs
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  useEffect(() => {
    if (!wanted) return;
    const y = panel.current!.getBoundingClientRect().top;
    if (y < 0 || y > window.innerHeight * 0.66) panel.current!.scrollIntoView();
  }, [wanted]);
  return (
    <>
      <h1>Trades</h1>
      <section>
        <h2>Live record</h2>
        <table className="numbers">
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Balance</th>
              <th scope="col">Change</th>
              <th scope="col">Trades won</th>
              <th scope="col">Weeks at +30%</th>
            </tr>
          </thead>
          <tbody>
            {BOOK_IDS.map((k) => {
              const a = firm.accounts[k];
              return (
                <tr key={k}>
                  <th scope="row">
                    {line.length > 1 && <i className={`key ${k}`} />}
                    {BOOKS[k]}
                  </th>
                  <td>{rs(a.equity)}</td>
                  <td className={a.equity > a.start ? "good" : a.equity < a.start ? "bad" : undefined}>{pctSigned(a.equity / a.start - 1, 1)}</td>
                  <td>
                    {a.won} of {a.trades}
                  </td>
                  <td>
                    {a.hits} of {a.weeks.length}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {line.length > 1 && (
          <Lines
            label="What the three practice accounts were worth after each session"
            dates={line.map((x) => x[0])}
            format={rs}
            mark={{ value: firm.accounts.firm.start, name: "Start" }}
            lines={BOOK_IDS.map((k) => ({ id: k, name: BOOKS[k], colour: COLOUR[k], values: firm.accounts[k].line.map((x) => x[1]) }))}
          />
        )}
        {live.length > 0 ? (
          <Signals rows={live} chosen={row.id} choose={choose} />
        ) : (
          <p className="note">{firm.days ? `No signals in ${count(firm.days, "session")} so far.` : `The record starts on ${shortDay(upcoming(now, firm.sessions))}.`}</p>
        )}
        {firm.missed.length > 0 && (
          <details className="more">
            <summary>{count(firm.missed.length, "day")} without a full record</summary>
            {firm.missed.map(([d, why]) => (
              <p key={d}>
                {date(d)}: {why}
              </p>
            ))}
          </details>
        )}
      </section>
      <section>
        <h2>Practice run</h2>
        <p>The bot traded the prices of {date(rehearsal.day.date)} once, as a test. It started late, so the firm missed the first signal.</p>
        <Signals rows={run} chosen={row.id} choose={choose} />
      </section>
      <div className="chosen-trade" ref={panel} id={row.id}>
        {story === "loading" ? <p className="note">Loading.</p> : <Trade key={row.id} s={story && story !== "gone" ? story : row} facts={facts} />}
        {story === "gone" && <p className="note">The charts and the AI review of this trade could not be loaded. The bot sends them again the next time it starts.</p>}
      </div>
    </>
  );
}
