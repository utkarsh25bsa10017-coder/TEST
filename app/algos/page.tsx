import type { Metadata } from "next";
import { Algos } from "@/components/Algos";
import { evidence } from "@/lib/data";
import { date, whole } from "@/lib/format";

export const metadata: Metadata = { title: "Ten algos" };

export default function Page() {
  const { algos } = evidence;
  return (
    <>
      <section className="lead">
        <h1>Ten day-trading algos, ten losses</h1>
        <p>
          Nine well-known methods and one trained model, each trading NIFTY futures by the minute. Eight of them make a little before costs. None makes enough to pay for them.
        </p>
        <p className="hint">
          Tested on {whole(algos.sessions)} market days from {date(algos.from)} to {date(algos.to)}, on the minute prices of the index itself, with the costs of futures. The trained model had to learn first, so its test covers {whole(algos.model_days)} of them.
        </p>
      </section>
      <Algos algos={algos} />
    </>
  );
}
