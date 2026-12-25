import type { Metadata } from "next";
import { STEPS } from "@/lib/day";
import { evidence } from "@/lib/data";
import { pct, sentence } from "@/lib/format";
import type { Seat } from "@/lib/types";

export const metadata: Metadata = { title: "Rules" };

function Seats({ rows }: { rows: Seat[] }) {
  return (
    <table className="text">
      <tbody>
        {rows.map((s) => (
          <tr key={s.id}>
            <th scope="row">{s.title}</th>
            <td>{sentence(s.duty)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Page() {
  const { org, limits } = evidence;
  const place = (s: Seat) => [...STEPS.flat(), "auditor", "ceo"].indexOf(s.id);
  const ai = org.filter((s) => s.kind === "ai").sort((a, b) => place(a) - place(b));
  const rows: [string, string][] = [
    ["Money in one trade", `${pct(limits.trial)} of the account while the rule is on trial, ${pct(limits.full)} once it has proved itself. One lot may cost up to ${pct(limits.one_lot)}.`],
    ["Loss in one day", `No new trade after losing ${pct(limits.day_loss)}, and never more than three trades.`],
    ["Fall from the highest balance", `Half-size trades after ${pct(limits.half_at)}, none after ${pct(limits.stop_at)}.`],
    ["Kind of trade", "Options are bought, never sold short. A trade cannot lose more than its price plus charges."],
    ["Overnight", "Everything is sold by 3:10 pm."],
    ["AI seats", "They can halve a trade or stop it. They cannot start one, enlarge one or change a rule."],
  ];
  return (
    <>
      <h1>Rules</h1>
      <section>
        <h2>How a trade happens</h2>
        <ol className="steps">
          <li>Every half hour from 11:00 am to 2:00 pm, the bot compares the SENSEX with its usual range for that time of day. The range is the average distance from the open over the last 14 sessions.</li>
          <li>If the SENSEX has just gone above the range, the rule buys a call. If it has just gone below, it buys a put. It takes the nearest expiry and the strike closest to the market.</li>
          <li>The fixed limits below decide the size.</li>
          <li>{STEPS.flat().length} AI seats review the trade, one step after another. If the review fails, there is no trade.</li>
          <li>The option is bought at the next minute&rsquo;s price and sold when the SENSEX is back inside the range at a half-hour check, or at 3:10 pm.</li>
        </ol>
      </section>
      <section>
        <h2>Fixed limits</h2>
        <table className="text">
          <tbody>
            {rows.map(([name, text]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>The three practice accounts</h2>
        <table className="text">
          <tbody>
            <tr>
              <th scope="row">The firm</th>
              <td>Follows the rule and the limits, and the AI seats have a say.</td>
            </tr>
            <tr>
              <th scope="row">Same rules, no AI</th>
              <td>Takes every trade within the limits. The difference shows whether the AI seats help.</td>
            </tr>
            <tr>
              <th scope="row">30% book</th>
              <td>Puts {pct(limits.chase)} of its money into every signal, to show what aiming for 30% a week is like.</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section>
        <h2>AI seats, in the order in which they work</h2>
        <Seats rows={ai} />
      </section>
      <section>
        <h2>Jobs done by code</h2>
        <Seats rows={org.filter((s) => s.kind === "code")} />
      </section>
    </>
  );
}
