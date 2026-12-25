import type { Metadata } from "next";
import { Trades } from "@/components/Trades";
import { rehearsal } from "@/lib/data";
import { facts } from "@/lib/facts";

export const metadata: Metadata = { title: "Trades" };

export default function Page() {
  return <Trades rehearsal={rehearsal} facts={facts} />;
}
