"use client";

import { useEffect, useState } from "react";
import { BOOK_IDS, BOOKS, checks, isActive, levelOf, log, nameOf, openGain, resultOf, type Check } from "@/lib/day";
import { clock, clockAt, clockOf, count, date, longDate, minuteOf, pctSigned, rs, rsSigned, sentence, shortDay, span, whole } from "@/lib/format";
import { health, ist, LAST_CHECK, moment, nextCheck, OPENS, OVER, upcoming, type Health } from "@/lib/session";
import type { Facts, Path, Plan, Snapshot } from "@/lib/types";
import { DayChart } from "./DayChart";
import { useLive, useNow } from "./Live";
import { Trade } from "./Trade";

type Tone = "good" | "bad" | undefined;
type Cell = { name: string; value: string; tone?: Tone; detail?: string; mood?: Tone };

/** What to do about something, and whether that is to start the bot. */
type Notice = { text: string; bad: boolean; start?: boolean };
const START = "cd ~/algo-trader && ./firm.sh";
const BOT: Record<Health["state"], Pick<Cell, "value" | "tone">> = {
  running: { value: "Running", tone: "good" },
  trouble: { value: "Has a problem", tone: "bad" },
  silent: { value: "No contact", tone: "bad" },
  off: { value: "Off" },
  done: { value: "Done for today" },
};
const ago = (sec: number) => (sec < 90 ? `${Math.max(0, Math.round(sec))} s ago` : `${Math.round(sec / 60)} min ago`);
const gain = (x: number): Tone => (Math.round(x) > 0 ? "good" : Math.round(x) < 0 ? "bad" : undefined);

/** The figures that matter most at this moment, and what to do if something is wrong. */
function figures(firm: Snapshot, now: number, next: string, plan: Plan | null): { cells: Cell[]; notice: Notice | null } {
  const { day: today, min } = ist(now);
  const h = health(firm, now);
  const day = firm.day?.date === today && firm.day.path ? firm.day : null;
  const open = next === today && min >= OPENS;
  const latest = day?.signals.at(-1);
  const mine = latest?.books.firm;
  const bot: Cell = { name: "Bot", ...BOT[h.state] };
  const auto = firm.auto ? clock(firm.auto) : null;
  const due = open || (next === today && firm.auto && min - OPENS >= minuteOf(firm.auto) + 5);
  const ended = firm.notes?.day === today && firm.notes.lines.at(-1)?.[1] === "Bot stopped by hand";
  if (h.state === "running" || h.state === "trouble") bot.detail = `Updated ${ago((now - Date.parse(firm.sent)) / 1000)}`;
  else if (h.state === "silent") bot.detail = `Last update ${clock(h.since)}`;
  else if (h.state === "off" && due) bot.detail = ended ? "Stopped by hand" : open ? "The market is open" : "It has not started";
  else if (h.state === "off") bot.detail = auto ? `Starts by itself at ${auto}` : `Start it before ${clockOf(11 * 60)}`;
  if (h.state === "off" && due && !ended) bot.tone = "bad";

  let notice: Notice | null = null;
  const when = next === today ? "today" : `on ${longDate(next).split(" ")[0]}`;
  if (h.state === "trouble") notice = { text: sentence(firm.now!.fault!), bad: true };
  else if (h.state === "silent") notice = { text: "The Mac may be asleep or offline. Open its lid and check the internet. If the bot has stopped, start it again in Terminal:", bad: true, start: true };
  else if (h.state === "off" && due && ended) notice = { text: "The bot was stopped by hand. To start it again today, in Terminal on the Mac:", bad: false, start: true };
  else if (h.state === "off" && due && auto) notice = { text: `The bot should have started by itself at ${auto}. Check that the Mac is awake and logged in, with its lid open. To start it by hand, in Terminal:`, bad: true, start: true };
  else if (h.state === "off" && due) notice = { text: "The market is open, but the bot is not running. Start it on the Mac, in Terminal:", bad: true, start: true };
  else if (h.state === "off" && day) notice = { text: "Today\u2019s record is not complete. The bot completes it the next time it starts.", bad: false };
  else if (h.state === "off" && auto) notice = { text: `The bot starts by itself ${when} at ${auto}. The Mac has to be on and logged in by then, with its lid open.`, bad: false };
  else if (h.state === "off") notice = { text: `To trade ${when}, start the bot on the Mac before 11:00 am and leave the lid open. In Terminal:`, bad: false, start: true };

  const p = day?.path;
  const v = p?.c.at(-1);
  const index: Cell | null =
    p?.open && v !== undefined ? { name: "SENSEX", value: whole(levelOf(p, v)), detail: `${pctSigned(v / 1e5, 2)} since the open` } : null;
  const session: Cell = { name: "Next session", value: shortDay(next), detail: `Opens 9:15 am, in ${span(moment(next, OPENS) - now)}` };
  const result: Cell = { name: "Today", value: rsSigned(resultOf(day, "firm")), detail: "The firm, after costs", tone: gain(resultOf(day, "firm")) };

  if (!open) {
    const cells = [bot, session];
    if (day) cells.push(...(index ? [index] : []), result);
    else {
      cells.push({ name: "First check", value: "11:00 am", detail: "Then every half hour to 2:00 pm" });
      if (plan?.path.open) cells.push({ name: "SENSEX", value: whole(plan.path.open), detail: `At 3:15 pm on ${shortDay(plan.of)}` });
    }
    return { cells, notice };
  }

  const holding = mine?.state === "open";
  const check = nextCheck(now, day ? day.signals.some((s) => BOOK_IDS.some((k) => isActive(s.books[k]))) : false);
  const so = latest && holding ? openGain(latest, "firm") : null;
  const position: Cell =
    latest && mine && isActive(mine)
      ? { name: "Position", value: holding ? `${count(mine.lots ?? 0, "lot")}, ${nameOf(latest)}` : mine.state === "review" ? "In AI review" : "Buying", detail: so === null ? `Signal at ${clock(latest.at)}` : `${rsSigned(so)} so far`, mood: so === null ? undefined : gain(so) }
      : { name: "Position", value: "None", detail: min > LAST_CHECK ? "No new trades after 2:00 pm" : "Waiting for a signal" };
  const cells = [
    bot,
    index ?? { name: "SENSEX", value: "\u2013", detail: "No prices yet" },
    check === null ? { name: "Next check", value: "\u2013", detail: min > LAST_CHECK ? "The last one was at 2:00 pm" : undefined } : { name: check === OVER ? "Sells at" : "Next check", value: clockOf(check), detail: `In ${span(moment(today, check) - now)}` },
    position,
    result,
  ];
  return { cells, notice };
}

/** The levels of each check. During the day the table fills up with what the checks found. */
function Checks({ rows, path, next, plan, busy }: { rows: Check[]; path: Path; next: number | null; plan: boolean; busy: boolean }) {
  const level = (v: number) => (path.open ? whole(levelOf(path, v)) : pctSigned(v / 1e5, 2));
  return (
    <table className={plan ? "checks plan" : "checks"}>
      <thead>
        <tr>
          <th scope="col">Check</th>
          <th scope="col">Call above</th>
          <th scope="col">Put below</th>
          {!plan && (
            <>
              <th scope="col">SENSEX</th>
              <th scope="col">Result</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.n} className={r.n === next ? "next" : r.signal ? "hit" : undefined}>
            <th scope="row">{clockAt(r.n)}</th>
            <td>
              {level(r.above)}
              <small>{pctSigned(r.above / 1e5, 2)}</small>
            </td>
            <td>
              {level(r.below)}
              <small>{pctSigned(r.below / 1e5, 2)}</small>
            </td>
            {!plan && (
              <>
                <td>{r.value === null ? "" : level(r.value)}</td>
                <td>{r.n === next ? "Next" : r.word || (busy && (next === null || r.n < next) ? "Checking" : "")}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const about = (x: number) => rs(Math.round(x / 100) * 100);

/** What a trade in the next session would be, as far as that is known before it opens. */
function Ahead({ plan, facts }: { plan: Plan; facts: Facts }) {
  const { expiry, lot, cap, strike, cost } = plan;
  const prices = [cost?.CE && `${about(cost.CE)} for a call`, cost?.PE && `${about(cost.PE)} for a put`].filter(Boolean).join(", ");
  const dear = cap && cost?.CE && cost.PE && Math.min(cost.CE, cost.PE) > cap;
  const rows: [string, string][] = [
    ["Option", `SENSEX call or put${expiry ? `, expiring ${date(expiry)}` : ""}. It takes the strike nearest the market${strike ? `, which was ${whole(strike)} at the last close` : ""}.`],
    ["Cost", [prices && `One lot${lot ? ` of ${lot}` : ""} was about ${prices} at the last close.`, cap && `One trade may cost up to ${rs(cap)}.`, dear && "At those prices the firm would stay out."].filter(Boolean).join(" ")],
    ["Before buying", "The AI seats review it. They can halve it or stop it."],
    ["Sold", "When the SENSEX is back inside its range at a half-hour check, or at 3:10 pm."],
    ["Most it can lose", "What the option cost, plus charges."],
    ["How likely", `${facts.odds} On the others the bot only watches.`],
  ];
  return (
    <section>
      <h2>If there is a signal</h2>
      <table className="text">
        <tbody>
          {rows.map(
            ([name, text]) =>
              text && (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{text}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
    </section>
  );
}

function Accounts({ firm, day, today }: { firm: Snapshot; day: string; today: boolean }) {
  const rec = firm.day?.date === day ? firm.day : null;
  return (
    <section>
      <h2>Practice accounts</h2>
      <table className="numbers">
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Balance</th>
            <th scope="col">{!rec ? "Change" : today ? "Today" : "That day"}</th>
            <th scope="col">Open now</th>
          </tr>
        </thead>
        <tbody>
          {BOOK_IDS.map((k) => {
            const a = firm.accounts[k];
            const x = rec ? resultOf(rec, k) : a.equity - a.start;
            const held = rec?.signals.find((s) => s.books[k].state === "open");
            const so = held ? openGain(held, k) : null;
            return (
              <tr key={k}>
                <th scope="row">{BOOKS[k]}</th>
                <td>{rs(a.equity)}</td>
                <td className={gain(x)}>{rsSigned(x)}</td>
                <td className={so === null ? undefined : gain(so)}>{!held ? "\u2013" : so === null ? count(held.books[k].lots ?? 0, "lot") : rsSigned(so)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Watches one trading day: its levels before the open, then every check, trade and fault as it happens. */
export function Monitor({ facts, small = false }: { facts: Facts; small?: boolean }) {
  const { firm, failed } = useLive();
  const now = useNow();
  const { day: today, min } = ist(now);
  const next = upcoming(now, firm.sessions);
  const done = firm.day?.path?.c.length ? firm.day : null; // the last day on record, which may still be going on
  const plan = firm.plan?.day === next ? firm.plan : null;
  const [picked, setPicked] = useState<string | null>(null);
  const choice = done && done.date !== next ? [done.date, next] : [];
  const shown = picked && choice.includes(picked) ? picked : done?.date === today ? today : next;
  const day = done?.date === shown ? done : null;
  const path = day?.path ?? plan?.path;
  const { cells, notice } = figures(firm, now, next, plan);
  const running = shown === today && min >= OPENS && min < OVER;
  const check = running ? nextCheck(now, false) : null;
  const lines = log(day, firm.notes, shown);

  const live = running && day ? cells[1] : null;
  const title = live ? `${live.value} ${pctSigned((day!.path!.c.at(-1) ?? 0) / 1e5, 2)}` : null;
  useEffect(() => {
    document.title = title ? `${title} | Monitor` : "Monitor | Paper Firm";
  }, [title]);

  return (
    <div className={small ? "monitor small" : "monitor"}>
      <dl className="figures">
        {cells.map((c) => (
          <div key={c.name}>
            <dt>{c.name}</dt>
            <dd className={c.tone}>{c.value}</dd>
            {c.detail && <dd className={`detail ${c.mood ?? ""}`}>{c.detail}</dd>}
          </div>
        ))}
      </dl>
      {failed && <p className="notice bad">This page cannot reach the site. Showing what was known at {clock(firm.sent.slice(11, 16))}.</p>}
      {notice && (
        <p className={notice.bad ? "notice bad" : "notice"}>
          {notice.text} {notice.start && <code>{START}</code>}
        </p>
      )}

      <div className="head">
        <h1>{longDate(shown)}</h1>
        {choice.length > 0 && (
          <div className="tabs" role="group" aria-label="Day">
            {choice.map((d) => (
              <button key={d} type="button" aria-pressed={d === shown} onClick={() => setPicked(d)}>
                {shortDay(d)}
              </button>
            ))}
          </div>
        )}
        {!small && (
          <button type="button" className="popout" onClick={() => window.open("/small", "monitor", "popup,width=420,height=760")}>
            Open in a small window
          </button>
        )}
      </div>

      {path ? (
        <div className="board">
          <section>
            <h2>{day ? "SENSEX and its usual range" : "Usual range"}</h2>
            <DayChart path={path} signals={day?.signals} label={`The SENSEX on ${longDate(shown)} against its usual range`} />
          </section>
          <section>
            <h2>Checks</h2>
            <Checks rows={checks(path, day?.signals ?? [])} path={path} next={check === null ? null : check - OPENS} plan={!day} busy={running && health(firm, now).state === "running"} />
            {!day && plan && (
              <p className="note">
                Counted from {whole(plan.path.open!)}, where the SENSEX was at 3:15 pm on {shortDay(plan.of)}. If it opens higher, the call levels rise with it. If it opens lower, the put levels fall.
              </p>
            )}
          </section>
        </div>
      ) : (
        <p className="note">{shown === today && firm.running ? "Waiting for the first prices." : "The levels appear here once the bot has the closing prices of the session before."}</p>
      )}

      {day && [...day.signals].reverse().map((s) => <Trade key={s.id} s={s} facts={facts} heard={firm.now?.stage && s.books.firm.state === "review" ? firm.heard : undefined} stage={firm.now?.stage} brief />)}

      <div className="board even">
        {!day && plan && <Ahead plan={plan} facts={facts} />}
        <Accounts firm={firm} day={shown} today={shown === today} />
        {lines.length > 0 && (
          <section>
            <h2>Log</h2>
            <ol className="log">
              {lines.map((x, i) => (
                <li key={lines.length - i}>
                  <time>{x.at}</time>
                  <span>{x.text}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
