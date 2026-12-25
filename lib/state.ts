import "server-only";
import { last } from "./data";
import { find } from "./shelf";
import type { Bench, Snapshot, State } from "./types";

/** A slow answer must not hold up the page. */
const soon = (x: Promise<unknown>) => Promise.race([x.catch(() => null), new Promise<null>((ok) => setTimeout(ok, 2000, null))]);

/** The newest state of the bot. */
export async function readState(): Promise<State> {
  const [firm, bench] = await Promise.all([soon(find("firm")), soon(find("bench"))]);
  const known = (firm as Snapshot | null)?.v === last.v; // a bot of another version may send something else
  return { at: new Date().toISOString(), firm: known ? (firm as Snapshot) : last, bench: bench as Bench | null };
}
