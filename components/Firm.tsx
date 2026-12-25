"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { STEPS } from "@/lib/day";
import { pct, pctSigned, sentence } from "@/lib/format";
import type { Evidence, Limits, Rehearsal, Said, Seat } from "@/lib/types";
import { Hold } from "./Hold";
import { useLive } from "./Live";
import { Mode } from "./Mode";
import { Verdict } from "./Verdict";

const SEES: Record<string, string> = {
  plan: "the planned trade",
  tests: "the test results",
  prices: "today’s prices",
  positioning: "where option traders and foreign investors are placed",
  volatility: "what options cost and how much the market moves",
  headlines: "today’s headlines",
  analysts: "the four analysts’ reports",
  consensus: "the Head of Research’s view",
  proposal: "the Portfolio Manager’s proposal",
  approvals: "what the approvers said",
  rules: "the fixed rules and their results",
  limits: "the bet limits",
  record: "the firm’s own record",
  result: "how the trade ended",
  audit: "the auditor’s report",
  meeting: "the minutes of the meeting",
};
/** When each AI seat speaks: five steps in a meeting, then two after the trade. */
const TURN: Record<string, number> = { ...Object.fromEntries(STEPS.flatMap((s, i) => s.seats.map((id) => [id, i + 1]))), auditor: 6, ceo: 7 };

function Detail({ seat, said }: { seat: Seat; said?: Said }) {
  return (
    <>
      <div className="job">
        <h2>{seat.title}</h2>
        <p>{seat.duty}</p>
        <p className="hint">
          {seat.kind === "ai" ? "An AI seat. " : "A fixed rule in code, not AI. "}
          {seat.sees.length > 0 && `It is shown ${seat.sees.map((x) => SEES[x] ?? x).join(", ").replace(/, ([^,]*)$/, " and $1")}, and nothing else.`}
        </p>
      </div>
      {said && (said.head || said.text.length > 0) && (
        <div className="said">
          <h3>{said.of ? `What it said, ${said.of}` : "Where it stands"}</h3>
          {said.head && (
            <p>
              <Verdict tone={said.tone}>{said.head}</Verdict>
            </p>
          )}
          {said.text.map((x) => (
            <p key={x}>{sentence(x)}</p>
          ))}
          {said.more.length > 0 && (
            <ul>
              {said.more.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

/** These bosses have their people side by side. Everyone else's are stacked in one column. */
const WIDE = ["owner", "ceo", "cio"];
/** Shown on a wide screen until a seat is chosen. */
const FIRST = "cio";

type Tree = { org: Seat[]; chosen: string | null; choose: (id: string, button: HTMLElement) => void; seats: Record<string, Said> };
const under = (org: Seat[], boss: string) => org.filter((s) => s.boss === boss);

/** How many columns of the chart someone's people take up. */
function columns(org: Seat[], id: string): number {
  if (!WIDE.includes(id)) return 1;
  const people = under(org, id);
  const bosses = people.filter((s) => under(org, s.id).length);
  return bosses.reduce((n, s) => n + columns(org, s.id), 0) + (bosses.length < people.length ? 1 : 0);
}

function Place({ seat, ...t }: Tree & { seat: Seat }) {
  return (
    <>
      <button type="button" className={`seat ${seat.kind}${t.chosen === null && seat.id === FIRST ? " first" : ""}`} aria-pressed={t.chosen === seat.id} onClick={(e) => t.choose(seat.id, e.currentTarget)}>
        <span>{seat.title}</span>
        {TURN[seat.id] && (
          <b>
            <span className="sr">, speaks </span>
            {TURN[seat.id]}
          </b>
        )}
      </button>
      {t.chosen === seat.id && (
        <div className="detail inline">
          <Detail seat={seat} said={t.seats[seat.id]} />
        </div>
      )}
      <People boss={seat.id} {...t} />
    </>
  );
}

function People({ boss, ...t }: Tree & { boss: string }) {
  const people = under(t.org, boss);
  if (!people.length) return null;
  if (!WIDE.includes(boss)) {
    return (
      <ul className="stack">
        {people.map((s) => (
          <li key={s.id}>
            <Place seat={s} {...t} />
          </li>
        ))}
      </ul>
    );
  }
  const bosses = people.filter((s) => under(t.org, s.id).length);
  const alone = people.filter((s) => !bosses.includes(s));
  return (
    <ul className="row">
      {bosses.map((s) => (
        <li key={s.id} style={{ "--span": columns(t.org, s.id) } as React.CSSProperties}>
          <Place seat={s} {...t} />
        </li>
      ))}
      {alone.length > 0 && (
        <li className="group">
          <ul className="stack">
            {alone.map((s) => (
              <li key={s.id}>
                <Place seat={s} {...t} />
              </li>
            ))}
          </ul>
        </li>
      )}
    </ul>
  );
}

function House({ limits, cut }: { limits: Limits; cut: string }) {
  const rules: [string, string][] = [
    ["Size of a bet", `${pct(limits.trial)} of the account while the rule is on trial, ${pct(limits.full)} once it has proved itself. One lot is the smallest possible trade, so it may cost up to ${pct(limits.one_lot)}.`],
    ["A bad day", `No new trade after losing ${pct(limits.day_loss)} in a day, and never more than three trades.`],
    ["A bad run", `Bets are halved after a fall of ${pct(limits.half_at)} and stop after ${pct(limits.stop_at)}. Now: ${cut}.`],
    ["Worst case", "Options are only bought, never sold short, so a trade cannot lose more than was paid for it, plus charges."],
    ["The AI seats", "They can shrink a trade or stop it. They cannot start one, make one bigger or change a rule."],
  ];
  return (
    <section className="panel">
      <h2>What nobody in the firm can change</h2>
      <dl className="house">
        {rules.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Firm({ org, rehearsal }: { org: Evidence["org"]; rehearsal: Rehearsal }) {
  const { state, firm } = useLive();
  const from = state === "ok" && firm ? firm : rehearsal;
  const [chosen, setChosen] = useState<string | null>(null);
  const beside = useRef<HTMLDivElement>(null);
  const seat = org.find((s) => s.id === (chosen ?? FIRST))!;
  const choose = (id: string, button: HTMLElement) => {
    if (window.matchMedia("(min-width: 62rem)").matches) {
      setChosen(id);
      requestAnimationFrame(() => beside.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
      return;
    }
    // On a phone the details open and close in place. The seat that was tapped stays under the finger.
    const y = button.getBoundingClientRect().top;
    flushSync(() => setChosen(id === chosen ? null : id));
    window.scrollBy({ top: button.getBoundingClientRect().top - y, behavior: "instant" });
  };
  const ai = org.filter((s) => s.kind === "ai").length;
  return (
    <Hold>
      <Mode rehearsal={rehearsal} />
      <section className="lead">
        <h1>
          {ai} AI seats and {org.length - ai} fixed rules
        </h1>
        <p>A rule finds each trade. The AI seats then weigh it from the bottom up, and three of them have to approve it before the Chief Investment Officer decides. Choose a seat to see its job and what it last said.</p>
      </section>
      <section className="panel org">
        <p className="legend">
          <span>
            <i className="swatch ai" /> AI seat
          </span>
          <span>
            <i className="swatch code" /> Fixed rule
          </span>
          <span>
            <b>1</b> to <b>7</b>: the order in which they speak
          </span>
        </p>
        <div className="tree" style={{ "--cols": columns(org, "owner") } as React.CSSProperties}>
          <div className="owner">You, the owner</div>
          <People boss="owner" org={org} chosen={chosen} choose={choose} seats={from.seats} />
        </div>
        <div className="detail beside" ref={beside} aria-live="polite">
          <Detail seat={seat} said={from.seats[seat.id]} />
        </div>
      </section>
      <House limits={from.limits} cut={from.limits.cut} />
      {firm && firm.ai.decided > 0 && (
        <p className="hint">
          On the {firm.ai.decided} signals they decided, the AI seats changed the firm&rsquo;s result by {pctSigned(firm.ai.effect / firm.capital, 2)} of its starting money.
        </p>
      )}
    </Hold>
  );
}
