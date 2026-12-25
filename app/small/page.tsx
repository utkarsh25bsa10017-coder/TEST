import type { Metadata } from "next";
import { Fresh } from "@/components/Fresh";
import { Monitor } from "@/components/Monitor";
import { facts } from "@/lib/facts";

export const metadata: Metadata = { title: "Monitor" };

/** The monitor without the menu, for a small window beside other work. */
export default function Page() {
  return (
    <main>
      <Fresh>
        <Monitor facts={facts} small />
      </Fresh>
    </main>
  );
}
