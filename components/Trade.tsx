import Link from "next/link";
import { answerOf, asked, BOOK_IDS, BOOKS, isActive, nameOf, openGain, paid, STEPS, whySold } from "@/lib/day";
import { clock, count, date, longDate, pct, rs, rsSigned, sentence } from "@/lib/format";
import type { Answer, Answers, Facts, Signal, Story } from "@/lib/types";
import { DayChart } from "./DayChart";
import { OptionChart } from "./OptionChart";

const tone = (x: number) => (Math.round(x) > 0 ? "good" : Math.round(x) < 0 ? "bad" : undefined);

/** What each account did: lots, prices and the result. */
function Fills({ s }: { s: Signal & Partial<Story> }) {
  return (
    <table className="numbers">
      <thead>
        <tr>
          <th scope="col">Account</th>
          <th scope="col">Lots</th>
          <th scope="col">Bought</th>
          <th scope="col">Sold</th>
          <th scope="col">Result</th>
        </tr>
      </thead>
      <tbody>
        {BOOK_IDS.map((k) => {
          const b = s.books[k];
          const so = "track" in s ? openGain(s as Story, k) : null;
          return (
            <tr key={k}>
              <th scope="row">{BOOKS[k]}</th>
              <td>{b.state === "none" ? "0" : b.lots}</td>
              <td>
                {b.in && (
                  <>
                    ₹{b.p_in!.toFixed(1)}
                    <small>{clock(b.in)}</small>
                  </>
                )}
              </td>
              <td>
                {b.out ? (
                  <>
                    ₹{b.p_out!.toFixed(1)}
                    <small>{clock(b.out)}</small>
                  </>
                ) : (
                  b.state === "open" && s.last && <small>now ₹{s.last.price.toFixed(1)}</small>
                )}
              </td>
              <td className={b.state === "closed" ? tone(b.net ?? 0) : so === null ? undefined : tone(so)}>
                {b.state === "closed" ? rsSigned(b.net ?? 0) : so !== null ? rsSigned(so) : { none: "No trade", review: "AI review", waiting: "Buying", open: "Open" }[b.state]}
                {b.in && <small>paid {paid(s, b)}</small>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Words({ a }: { a: Answer }) {
  const more: [string, string | undefined][] = [
    ["Biggest risk", a.biggest_risk],
    ["Where the analysts differ", a.disagreement],
    ["Watch for", a.watch_for],
  ];
  return (
    <div className="words">
      {[a.summary, a.reason, ...(a.points ?? [])].filter(Boolean).map((x) => (
        <p key={x}>{sentence(x!)}</p>
      ))}
      {more.map(
        ([name, text]) =>
          text && (
            <p key={name}>
              {name}: {sentence(text)}
            </p>
          ),
      )}
    </div>
  );
}

/** The AI seats' answers in the order in which they give them. Each opens to show its reasons. */
function Review({ answers, live, seats }: { answers: Answers; live: boolean; seats: Facts["seats"] }) {
  const waiting = asked(answers);
  return (
    <ol className="review">
      {STEPS.flat().map((id) => {
        const a = answers[id];
        if (!a)
          return (
            <li key={id} className="wait">
              <span>{seats[id]}</span>
              <span>{waiting.includes(id) ? (live ? "Thinking" : "No answer") : live ? "" : "Not asked"}</span>
            </li>
          );
        const { word, no } = answerOf(a);
        return (
          <li key={id}>
            <details open={no}>
              <summary>
                <span>{seats[id]}</span>
                <span className={no ? "bad" : undefined}>{word}</span>
              </summary>
              <Words a={a} />
            </details>
          </li>
        );
      })}
    </ol>
  );
}

type Props = {
  s: Signal & Partial<Story>;
  facts: Facts;
  /** Given while the AI seats are deciding: the answers so far, and what is being done. */
  heard?: Answers;
  stage?: string;
  /** For the monitor: without the day's chart, which is already there, and only the result once the trade is over. */
  brief?: boolean;
};

/** One signal and what came of it. */
export function Trade({ s, facts, heard, stage, brief = false }: Props) {
  const { firm, copy } = s.books;
  const answers = heard ?? s.meeting?.answers;
  const failed = s.rules?.filter((r) => !r.passed) ?? [];
  const { auditor, ceo } = s.review ?? {};
  const after: [string, string | undefined][] = [
    ["What happened", auditor?.what_happened],
    ["Luck or skill", auditor?.luck_or_skill],
    ["Lesson", auditor?.lesson],
    ["Instruction for the next trades", ceo?.instruction],
  ];
  const over = BOOK_IDS.every((k) => !isActive(s.books[k]));
  const text = [
    `The SENSEX was ${s.side > 0 ? "above" : "below"} its usual range.`,
    firm.state === "none" && firm.why ? sentence(firm.why) : "",
    firm.state === "none" && copy.in ? "The accounts without AI bought it." : "",
    s.end !== null && (firm.out || copy.out) ? whySold(s) : "",
    !over && (firm.state === "open" || copy.state === "open") ? "It is sold when the SENSEX is back inside its range at a half-hour check, or at 3:10 pm." : "",
  ];
  return (
    <article className="trade">
      <h2>
        {brief ? "" : `${longDate(s.day)}, `}
        {clock(s.at)}: buy the SENSEX {nameOf(s)}, {date(s.expiry)}
      </h2>
      <p>{text.filter(Boolean).join(" ")}</p>
      {!brief && s.path && s.path.c.length > 0 && <DayChart path={s.path} signals={[s]} label={`The SENSEX on ${longDate(s.day)} against its usual range`} />}
      <div className={brief && over ? undefined : "board even"}>
        <section>
          <Fills s={s} />
          {brief && over && (
            <p className="note">
              <Link href={`/trades#${s.id}`}>Charts and AI review</Link>
            </p>
          )}
          {!(brief && over) && s.size_why && firm.lots ? (
            <p className="note">
              Why {count(firm.lots, "lot")}: {sentence(s.size_why)}
            </p>
          ) : null}
          {!(brief && over) && s.track && s.track.length > 1 && (
            <>
              <h3>Price of the option</h3>
              <OptionChart s={s as Story} />
              <p className="note">The dashed line is the price that was paid.</p>
            </>
          )}
        </section>
        {answers && !(brief && over) && (
          <section>
            <h3>{heard ? `AI review: ${(stage ?? "").toLowerCase().replace(/\.$/, "") || "in progress"}` : `AI review, ${clock(s.meeting!.began)} to ${clock(s.meeting!.ended)}`}</h3>
            <Review answers={answers} live={Boolean(heard)} seats={facts.seats} />
            <p className="note">A percentage is that seat&rsquo;s estimate of the chance of a profit. In the tests {pct(facts.won)} of the trades made money.</p>
          </section>
        )}
      </div>
      {!brief && (auditor || ceo) && (
        <section>
          <h3>Review after the trade</h3>
          {auditor && !auditor.rules_followed && <p className="bad">Rules were broken.</p>}
          <table className="text">
            <tbody>
              {after.map(
                ([name, text]) =>
                  text && (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{sentence(text)}</td>
                    </tr>
                  ),
              )}
            </tbody>
          </table>
        </section>
      )}
      {!brief && s.rules && s.rules.length > 0 && (
        <details className="more" open={failed.length > 0}>
          <summary>{failed.length ? `${count(failed.length, "fixed rule")} not met` : `All ${s.rules.length} fixed rules were met`}</summary>
          <table>
            <tbody>
              {s.rules.map((r) => (
                <tr key={r.rule}>
                  <th scope="row">{r.rule}</th>
                  <td>{sentence(r.detail)}</td>
                  <td className={r.passed ? undefined : "bad"}>{r.passed ? "Met" : "Not met"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {!brief && copy.state === "closed" && firm.state !== "closed" && copy.cost ? <p className="note">Without AI, the same signal cost {rs(copy.cost)} and returned {rsSigned(copy.net ?? 0)}.</p> : null}
    </article>
  );
}
