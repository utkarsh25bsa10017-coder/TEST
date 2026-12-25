"use client";

import Link from "next/link";
import { clock, longDate } from "@/lib/format";
import type { Rehearsal } from "@/lib/types";
import { useLive } from "./Live";

/** Says what kind of figures the page shows: the public recording, or the live accounts. */
export function Mode({ rehearsal, intro = "" }: { rehearsal: Rehearsal; intro?: string }) {
  const { state, firm, age, stale } = useLive();
  if (state === "ok" && firm) {
    const quiet = firm.running && age > 5;
    const day = firm.sent.slice(0, 10);
    const time = clock(firm.sent.slice(11, 16));
    return (
      <p className="mode" role="status">
        <strong className={quiet || stale ? "tag warn" : "tag"}>{firm.running ? (quiet || stale ? "Behind" : "Live") : "Closed"}</strong>{" "}
        {stale
          ? `This page cannot reach its server. Showing what it knew at ${time}.`
          : quiet
            ? `Nothing new from the Mac since ${time}${age > 720 ? ` on ${longDate(day)}` : ""}. It may be asleep or offline.`
            : firm.running
              ? `Practice money, updated ${time}.`
              : `The firm is not running. Next session: ${longDate(firm.next)}. Last update ${time} on ${longDate(day)}.`}
      </p>
    );
  }
  return (
    <p className="mode">
      <strong className="tag">Rehearsal</strong>{" "}
      <span>
        {intro} This is the firm&rsquo;s one full practice run, made on {longDate(rehearsal.made)} with the real prices of {longDate(rehearsal.day.date)}.{" "}
        {state === "down" ? (
          "The live accounts cannot be reached right now."
        ) : (
          <>
            <Link href="/signin">Sign&nbsp;in</Link> for the live accounts.
          </>
        )}
      </span>
    </p>
  );
}
