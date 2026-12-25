import { BOOK_IDS, BOOKS, END, optionOf, phase, whySold } from "@/lib/day";
import { clock, count, date, pctSigned, rs, rsSigned, sentence, whole } from "@/lib/format";
import type { Book, Day, Story } from "@/lib/types";
import { DayChart } from "./DayChart";
import { Meeting } from "./Meeting";
import { Verdict } from "./Verdict";

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
const price = (x?: number) => (x === undefined ? "" : `₹${x.toFixed(1)}`);

/** The result of a trade in a few words. */
export function outcome(b: Book): string {
  if (b.state === "closed") return rsSigned(b.net ?? 0);
  return { none: "No trade", review: "Deciding", waiting: "Buying", open: "Open" }[b.state];
}

function Accounts({ s }: { s: Story }) {
  const books = BOOK_IDS.map((k) => ({ k, b: s.books[k] }));
  const rows: [string, (b: Book) => string][] = [
    ["Lots", (b) => (b.in ? String(b.lots) : "0")],
    ["Bought", (b) => (b.in ? `${price(b.p_in)} at ${clock(b.in)}` : "")],
    ["Sold", (b) => (b.out ? `${price(b.p_out)} at ${clock(b.out)}` : "")],
    ["Paid", (b) => (b.cost ? rs(b.cost) : "")],
    ["Charges", (b) => (b.fees ? rs(b.fees) : "")],
    ["Result", outcome],
  ];
  return (
    <div className="scroll">
      <table className="accounts">
        <thead>
          <tr>
            <td />
            {books.map(({ k }) => (
              <th key={k} scope="col">
                <i className={`key ${k}`} />
                {BOOKS[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, f]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {books.map(({ k, b }) => (
                <td key={k}>{f(b)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Everything about one signal: the chart, the accounts, the rules, the meeting and what was learned. */
export function TradeStory({ s }: { s: Story }) {
  const what = optionOf(s);
  const { firm, copy } = s.books;
  const day: Day = { date: s.day, path: s.path, signals: [s] };
  const top = Math.min(s.path?.c.length ?? 0, END);
  const passed = s.rules.filter((r) => r.passed).length;
  const { auditor, ceo } = s.review ?? {};
  const title = {
    closed: `Bought a ${what}, ${(firm.net ?? 0) > 0 ? "made" : "lost"} ${rs(Math.abs(firm.net ?? 0))}`,
    open: `Holding a ${what}`,
    waiting: `Buying a ${what}`,
    review: "The AI seats are deciding",
    none: "The firm stayed out",
  }[firm.state];
  return (
    <article className="story">
      <header>
        <h2>{title}</h2>
        <p>
          {date(s.day)}, {clock(s.at)}. The SENSEX was {s.side > 0 ? "above" : "below"} its usual range, so the rule wanted to buy a {what}
          {s.strike ? `: the SENSEX ${whole(s.strike)} ${what} that ends on ${date(s.expiry)}` : ""}.
          {firm.state === "none" && firm.why ? ` ${sentence(firm.why)}` : ""}
          {s.end !== null && phase(s, END, "copy") === "closed" ? ` ${whySold(s)}` : ""}
          {copy.state === "closed" && copy.cost ? ` Without AI it returned ${pctSigned((copy.net ?? 0) / copy.cost, 1)} of the price paid, after charges.` : ""}
        </p>
      </header>
      {s.path && top > 0 && (
        <section>
          <DayChart day={day} n={top} top={top} />
        </section>
      )}
      <section>
        <h3>What each account did</h3>
        <Accounts s={s} />
        {s.size_why && firm.lots ? <p className="hint">Why {count(firm.lots, "lot")}: {sentence(s.size_why)}</p> : null}
      </section>
      {(auditor || ceo) && (
        <section className="after">
          <h3>What the firm took from it</h3>
          {auditor && (
            <>
              <p>
                <Verdict tone={auditor.rules_followed ? "good" : "bad"}>{auditor.rules_followed ? "Rules followed" : "Rules broken"}</Verdict>
              </p>
              <p>
                <strong>Internal Auditor:</strong> {auditor.what_happened}
              </p>
              <p>
                <strong>Luck or skill:</strong> {auditor.luck_or_skill}
              </p>
              <p>
                <strong>Lesson:</strong> {auditor.lesson}
              </p>
            </>
          )}
          {ceo?.instruction && (
            <p>
              <strong>Chief Executive&rsquo;s instruction:</strong> {ceo.instruction}
            </p>
          )}
        </section>
      )}
      {s.meeting && (
        <section>
          <h3>The meeting</h3>
          <Meeting answers={s.meeting.answers} />
        </section>
      )}
      {s.rules.length > 0 && (
        <details className="figures" open={passed < s.rules.length}>
          <summary>
            {passed} of {s.rules.length} fixed rules passed
          </summary>
          <ul className="rules">
            {s.rules.map((r) => (
              <li key={r.rule}>
                <Verdict tone={r.passed ? "good" : "bad"}>{r.rule}</Verdict>
                <span>{cap(r.detail)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
