"use client";

import { useState } from "react";
import { STEPS } from "@/lib/day";
import { SEATS, USUAL, verdict } from "@/lib/seats";
import type { Answer, Answers } from "@/lib/types";
import { Verdict } from "./Verdict";

function Chance({ value }: { value: number }) {
  return (
    <span className="chance">
      <span className="scale" aria-hidden="true">
        <i style={{ left: `${USUAL}%` }} />
        <b style={{ left: `${value}%` }} />
      </span>
      {Math.round(value)}%
    </span>
  );
}

function Words({ a }: { a: Answer }) {
  const extra: [string, string | undefined][] = [
    ["Biggest risk", a.biggest_risk],
    ["Where the analysts differ", a.disagreement],
    ["Watch for", a.watch_for],
  ];
  return (
    <>
      {a.summary && <p>{a.summary}</p>}
      {a.reason && <p>{a.reason}</p>}
      {a.points && (
        <ul>
          {a.points.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {extra.map(
        ([name, text]) =>
          text && (
            <p key={name}>
              <strong>{name}:</strong> {text}
            </p>
          ),
      )}
    </>
  );
}

type Props = {
  answers: Answers;
  /** Whether the meeting is still to come, going on, or over. */
  stage?: "ahead" | "on" | "over";
  /** What to say while no seat has answered. */
  silence?: string;
};

/** What each AI seat answered, in the order in which they speak. */
export function Meeting({ answers, stage = "over", silence = "No seat answered." }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const spoken = STEPS.flatMap((s) => s.seats).filter((id) => answers[id]);
  const stopped = spoken.findLast((id) => verdict(answers[id])?.tone === "bad"); // whoever stopped the trade has the most to say
  const open = chosen && answers[chosen] ? chosen : (stopped ?? spoken.at(-1) ?? null);
  const current = stage === "on" ? STEPS.findIndex((s) => s.seats.some((id) => !answers[id])) : -1;
  return (
    <div className="meeting">
      <ol className="steps">
        {STEPS.map((step, i) => (
          <li key={step.name}>
            <h3>{step.name}</h3>
            <ul>
              {step.seats.map((id) => {
                const a = answers[id];
                const said = a && verdict(a);
                return (
                  <li key={id}>
                    <button type="button" disabled={!a} aria-pressed={open === id} onClick={() => setChosen(id)}>
                      <span>{SEATS[id].title}</span>
                      {!a ? <span className="wait">{stage === "over" ? "no answer" : i === current ? "thinking" : "waiting"}</span> : said ? <Verdict tone={said.tone}>{said.word}</Verdict> : <Chance value={a.chance_of_profit ?? 0} />}
                    </button>
                    {a && open === id && (
                      <div className="words inline">
                        <Words a={a} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <div className="words beside">
        {open ? (
          <>
            <h3>{SEATS[open].title}</h3>
            <Words a={answers[open]} />
          </>
        ) : (
          <p className="wait">{silence}</p>
        )}
      </div>
      <p className="hint">
        Percentages are each seat&rsquo;s estimate of the chance of a profit. The upright line marks {USUAL}%, the usual share: about one trade in three makes money, and those gain about three times what the others lose.
      </p>
    </div>
  );
}
