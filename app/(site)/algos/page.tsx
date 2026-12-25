import type { Metadata } from "next";
import { Algos } from "@/components/Algos";
import { evidence } from "@/lib/data";
import { date, whole } from "@/lib/format";

export const metadata: Metadata = { title: "Ten algos" };

export default function Page() {
  const { algos } = evidence;
  const before = algos.rows.filter((r) => r.gross > 0).length;
  return (
    <>
      <h1>Ten day-trading algos</h1>
      <p>
        All ten lost money after costs. Before costs {before} were slightly ahead, but tax, charges and slippage take about {Math.round(algos.rows[0].gross - algos.rows[0].net)} points from every trade.
      </p>
      <p className="note">
        Each trades one lot of NIFTY futures by the minute, where one point is worth ₹65. Tested on {whole(algos.sessions)} market days from {date(algos.from)} to {date(algos.to)}. The trained model had to learn first, so its test covers {whole(algos.model_days)} of them.
      </p>
      <Algos algos={algos} />
    </>
  );
}
