"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BOOK_IDS, BOOKS, optionOf } from "@/lib/day";
import { clock, count, date, longDate, pct, pctSigned, rs, whole } from "@/lib/format";
import type { Account, BookId, Rehearsal, Signal, Story } from "@/lib/types";
import { Lines } from "./Lines";
import { useLive } from "./Live";
import { Mode } from "./Mode";
import { outcome, TradeStory } from "./TradeStory";

const COLOUR: Record<BookId, string> = { firm: "var(--firm)", copy: "var(--copy)", chase: "var(--chase)" };

function hash(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return ""; // not a trade's name
  }
}

/** The part of the address after #, which names the chosen trade. */
function useHash(): string {
  return useSyncExternalStore(
    (f) => {
      window.addEventListener("hashchange", f);
      return () => window.removeEventListener("hashchange", f);
    },
    hash,
    () => "",
  );
}

/** The whole story of a live signal. Today's are already here; older ones are fetched. */
function useStory(row: Signal | undefined, ready: Story | undefined): [Story | "loading" | "failed" | null, () => void] {
  const [tries, setTries] = useState(0);
  const mark = row ? `${tries} ${JSON.stringify(row)}` : "";
  const [got, setGot] = useState<{ mark: string; story: Story | "failed" } | null>(null);
  const need = row && !ready ? row.id : null;
  useEffect(() => {
    if (!need) return;
    const stop = new AbortController();
    fetch(`/api/signal/${need}`, { cache: "no-store", signal: AbortSignal.any([stop.signal, AbortSignal.timeout(15000)]) })
      .then((r) => (r.ok ? (r.json() as Promise<Story>) : Promise.reject(new Error(String(r.status)))))
      .then((story) => setGot({ mark, story }))
      .catch(() => !stop.signal.aborted && setGot({ mark, story: "failed" }));
    return () => stop.abort();
  }, [need, mark]);
  return [!row ? null : (ready ?? (got?.mark === mark ? got.story : "loading")), () => setTries((n) => n + 1)];
}

function Totals({ accounts }: { accounts: Record<BookId, Account> }) {
  return (
    <div className="scroll">
      <table className="totals">
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Now</th>
            <th scope="col">Change</th>
            <th scope="col">Trades won</th>
            <th scope="col">Weeks at +30%</th>
          </tr>
        </thead>
        <tbody>
          {BOOK_IDS.map((k) => {
            const a = accounts[k];
            return (
              <tr key={k}>
                <th scope="row">
                  <i className={`key ${k}`} />
                  {BOOKS[k]}
                </th>
                <td>
                  <strong>{rs(a.equity)}</strong>
                </td>
                <td>{pctSigned(a.equity / a.start - 1, 1)}</td>
                <td>{`${a.won} of ${a.trades}`}</td>
                <td>{`${a.hits} of ${a.weeks.length}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Trades({ rehearsal }: { rehearsal: Rehearsal }) {
  const panel = useRef<HTMLDivElement>(null);
  const live = useLive();
  const firm = live.state === "ok" ? live.firm : null;
  const { signals, accounts } = firm ?? rehearsal;
  const rows = [...signals].reverse();
  const wanted = useHash();
  const row = rows.find((s) => s.id === wanted) ?? rows[0];
  const day = firm ? firm.day : rehearsal.day;
  const here = day?.signals.find((s) => s.id === row?.id);
  const [story, again] = useStory(row, here && { ...here, path: day!.path });
  const line = accounts.firm.line;
  const missed = firm?.missed ?? [];
  const choose = (e: React.MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opens another tab or window
    e.preventDefault();
    window.history.pushState(null, "", `#${id}`); // Next adds its own notes to this entry, which the Back button needs
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    const y = panel.current!.getBoundingClientRect().top;
    if (y < 0 || y > window.innerHeight * 0.66) panel.current!.scrollIntoView();
  };

  return (
    <>
      <Mode rehearsal={rehearsal} />
      <section className="lead">
        <h1>{rows.length ? `${count(rows.length, "signal")} ${firm ? "so far" : "that day"}` : "No signals yet"}</h1>
        <p>
          {rows.length
            ? "Every time the rule wanted to trade, with what each account did about it."
            : `The first session is ${longDate(firm?.next ?? rehearsal.start)}. Most days have no signal: the tests saw 241 trades in 740 days.`}
        </p>
      </section>
      {rows.length > 0 && (
        <section className="panel">
          <Totals accounts={accounts} />
          {line.length > 1 && (
            <Lines
              label="What the three practice accounts were worth after each session"
              dates={line.map((x) => x[0])}
              format={rs}
              mark={{ value: accounts.firm.start, name: "Start" }}
              lines={BOOK_IDS.map((k) => ({ id: k, name: BOOKS[k], colour: COLOUR[k], values: accounts[k].line.map((x) => x[1]) }))}
            />
          )}
        </section>
      )}
      {row && (
        <div className="split">
          <nav className="list" aria-label="Signals">
            <ul>
              {rows.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} aria-current={s.id === row.id ? "true" : undefined} onClick={(e) => choose(e, s.id)}>
                    <span>
                      {date(s.day).slice(0, -5)}, {clock(s.at)}
                    </span>
                    <strong>{outcome(s.books.firm)}</strong>
                    <small>
                      SENSEX {s.strike ? whole(s.strike) : ""} {optionOf(s)}
                    </small>
                    <small>Without AI: {outcome(s.books.copy)}</small>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="panel" ref={panel}>
            {rows.map((s) => (
              <span key={s.id} id={s.id} className="target" />
            ))}
            {story === "loading" && <p>Loading this trade…</p>}
            {story === "failed" && (
              <>
                <p>This trade could not be loaded.</p>
                <button type="button" className="main" onClick={again}>
                  Try again
                </button>
              </>
            )}
            {story && typeof story === "object" && <TradeStory key={story.id} s={story} />}
          </div>
        </div>
      )}
      {missed.length > 0 && (
        <section className="panel">
          <h2>{count(missed.length, "day")} the firm missed</h2>
          <ul className="plain">
            {missed.map(([d, why]) => (
              <li key={d}>
                <strong>{date(d)}:</strong> {why}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!firm && (
        <p className="hint">
          This run differs from a real day in two ways. It started at 1:50 pm, so the firm missed the 11:30 am signal. That week&rsquo;s options had already expired, so it used those for the week after. They trade less, so it accepted 10 traded lots in the last half hour instead of the usual 50.
        </p>
      )}
      {firm && firm.ai.decided > 0 && (
        <p className="hint">
          The AI seats have decided {count(firm.ai.decided, "signal")}. Compared with the same rules without AI, they have {firm.ai.effect >= 0 ? "added" : "cost"} {rs(Math.abs(firm.ai.effect))}. The firm also buys a few minutes later, after the meeting, which can help or hurt.
          {firm.ai.failed ? ` ${count(firm.ai.failed, "meeting")} broke off.` : ""} One trade in three making money is normal ({pct(0.35)} in the tests).
        </p>
      )}
    </>
  );
}
