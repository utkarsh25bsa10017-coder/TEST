import type { Metadata } from "next";
import { Hold } from "@/components/Hold";
import { Trades } from "@/components/Trades";
import { rehearsal } from "@/lib/data";

export const metadata: Metadata = { title: "Trades" };

export default function Page() {
  return (
    <Hold>
      <Trades rehearsal={rehearsal} />
    </Hold>
  );
}
