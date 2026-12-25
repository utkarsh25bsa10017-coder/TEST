import type { Metadata } from "next";
import { Firm } from "@/components/Firm";
import { evidence, rehearsal } from "@/lib/data";

export const metadata: Metadata = { title: "The firm" };

export default function Page() {
  return <Firm org={evidence.org} rehearsal={rehearsal} />;
}
