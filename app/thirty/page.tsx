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
    ["It may be luck", `The average trade made ${pctSigned(all.average, 1)}. After only ${all.trades} trades, the true figure could be anywhere from ${pctSigned(all.lo99, 1)} to ${pctSigned(all.hi99, 1)} (99% range).`],
    ["It was picked from many ideas", "The best of many ideas always looks better than it is. Two of the three test years also helped to choose this one."],
    ["One trade carried the last year", `Without its best trade, the average since ${date(sealed.since)} falls from ${pctSigned(sealed.average, 1)} to ${pctSigned(without, 1)}.`],
    ["Big bets would do worse", "The test gives every order the usual price, however large it is. A real market does not."],
  ];
  return (
    <>
      <section className="lead">
        <h1>Can it make 30% a week?</h1>
        <p>
          No. With bets of about {pct(own.stake)}, like the firm&rsquo;s, {own.hits === 0 ? "none" : own.hits} of the {own.weeks} tested weeks got there. With {pct(big.stake)} bets, {big.hits} did, and the account fell {pct(big.fall)} on the way. Nearly all of the profit came from {rule.best} trades out of {rule.all.trades}.
        </p>
        <p className="hint">
          Tested on {whole(rule.sessions)} market days from {date(rule.from)} to {date(rule.to)}, with real option prices, charges and slippage. Move the slider to see what each bet size would have done.
        </p>
      </section>
      <Thirty rule={rule} />
      <section className="panel">
        <h2>Why the tests may flatter it</h2>
        <ul className="tried">
          {doubts.map(([name, text]) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>What else was tried</h2>
        <ul className="tried">
          {tested.map(([idea, on, result, verdict]) => (
            <li key={idea}>
              <h3>{idea}</h3>
              <p>{sentence(result)}</p>
              <p className="hint">
                {on}. <strong>{verdict}.</strong>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
