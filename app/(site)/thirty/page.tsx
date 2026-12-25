import type { Metadata } from "next";
import { Thirty } from "@/components/Thirty";
import { evidence } from "@/lib/data";
import { date, pct, pctSigned, sentence, whole } from "@/lib/format";

export const metadata: Metadata = { title: "30% test" };

export default function Page() {
  const { rule, tested, limits } = evidence;
  const at = (stake: number) => rule.table.find((t) => t.stake === stake)!;
  const [own, big] = [at(limits.trial), at(0.2)];
  const { all, sealed } = rule;
  const last = rule.trades.filter(([day]) => day >= sealed.since).map((t) => t[2]);
  const without = (last.reduce((a, b) => a + b, 0) - Math.max(...last)) / (last.length - 1);
  const doubts: [string, string][] = [
    ["Luck", `The average trade made ${pctSigned(all.average, 1)}. After ${all.trades} trades, the true figure could be anywhere from ${pctSigned(all.lo99, 1)} to ${pctSigned(all.hi99, 1)} (99% range).`],
    ["Few big winners", `Nearly all of the profit came from ${rule.best} trades. Without them, the average trade made ${pctSigned(all.without_best, 1)}.`],
    ["Choice", "The rule was picked from many ideas, and the best of many always looks better than it is. Two of the three test years helped to choose it."],
    ["The last year", `One trade carried it. Without that trade, the average since ${date(sealed.since)} falls from ${pctSigned(sealed.average, 1)} to ${pctSigned(without, 1)}.`],
    ["Large orders", "The test gives every order the usual price, however large it is. A real market does not."],
  ];
  return (
    <>
      <h1>Can it make 30% a week?</h1>
      <p>
        No. At the firm&rsquo;s bet size of about {pct(own.stake)}, {own.hits === 0 ? "none" : own.hits} of the {own.weeks} tested weeks got there. At {pct(big.stake)}, {big.hits} weeks did, and the account fell {pct(big.fall)} on the way.
      </p>
      <p className="note">
        Tested on {whole(rule.sessions)} market days from {date(rule.from)} to {date(rule.to)}, with real option prices, charges and slippage.
      </p>
      <Thirty rule={rule} />
      <section>
        <h2>Why the result may still be too good</h2>
        <table className="text">
          <tbody>
            {doubts.map(([name, text]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Other ideas that were tested</h2>
        <table className="text">
          <tbody>
            {tested.map(([idea, on, result, verdict]) => (
              <tr key={idea}>
                <th scope="row">{idea}</th>
                <td>
                  {sentence(result)} {verdict}.<small>{on}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
