import type { Metadata } from "next";
import { Monitor } from "@/components/Monitor";
import { facts } from "@/lib/facts";

export const metadata: Metadata = { title: "Monitor" };

export default function Page() {
  return <Monitor facts={facts} />;
}
