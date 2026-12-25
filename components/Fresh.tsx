import { connection } from "next/server";
import { Suspense } from "react";
import { readState } from "@/lib/state";
import { LiveProvider } from "./Live";

async function Load({ children }: { children: React.ReactNode }) {
  await connection();
  return <LiveProvider first={await readState()}>{children}</LiveProvider>;
}

/** Gives a page the bot's newest state. The menu around it does not wait for that. */
export function Fresh({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="note">Loading.</p>}>
      <Load>{children}</Load>
    </Suspense>
  );
}
