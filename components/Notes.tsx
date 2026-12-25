import { BOOK_IDS, BOOKS, moneyAt } from "@/lib/day";
import { count, pctSigned, rs, rsSigned } from "@/lib/format";
import type { Account, BookId, Day } from "@/lib/types";
import { Rosette } from "./Rosette";

/** The three practice accounts, as specimen banknotes. */
export function Notes({ accounts, day, n, latest, chase }: { accounts: Record<BookId, Account>; day: Day | null; n: number; latest: boolean; chase: number }) {
  const about: Record<BookId, string> = {
    firm: "12 AI seats have a say",
    copy: "shows whether the AI helps",
    chase: `bets ${Math.round(chase * 100)}% to chase 30% a week`,
  };
  return (
    <ul className="notes" aria-label="The three practice accounts">
      {BOOK_IDS.map((k) => {
        const a = accounts[k];
        const now = moneyAt(a, day, n, k, latest);
        const gain = now - a.start;
        return (
          <li key={k} className={`banknote ${k}`}>
            <h3>{BOOKS[k]}</h3>
            <p className="amount">{rs(now)}</p>
            <p className="aside">
              {a.broke ? `Went broke ${count(a.broke, "time")} and started again` : Math.round(gain) ? `${rsSigned(gain)} (${pctSigned(gain / a.start, 1)})` : about[k]}
            </p>
            <span className="specimen" aria-hidden="true">
              <i>नमूना</i> SPECIMEN
            </span>
            <Rosette />
          </li>
        );
      })}
    </ul>
  );
}
