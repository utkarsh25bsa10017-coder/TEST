import "server-only";
import type { Lock } from "./lock.ts";

/**
 * The Redis database that the owner's Mac writes to. Connecting it in Vercel sets KV_REST_API_URL and KV_REST_API_TOKEN,
 * with a prefix if the owner chose one. The two must belong together, so the second name is made from the first.
 */
function database(): { url: string; token: string } | null {
  for (const [name, url] of Object.entries(process.env)) {
    const token = /REST(_API)?_URL$/.test(name) ? process.env[name.replace(/URL$/, "TOKEN")] : undefined;
    if (url && token) return { url, token };
  }
  return null;
}

export const NAME = "paperfirm:";
export const linked = () => database() !== null;

export async function redis<T>(...command: (string | number)[]): Promise<T> {
  const db = database();
  if (!db) throw new Error("Redis: not connected");
  const r = await fetch(db.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${db.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command.map(String)),
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  const x = (await r.json()) as { result?: T; error?: string };
  if (!r.ok || x.error) throw new Error(`Redis: HTTP ${r.status}`);
  return x.result as T;
}

let known: { lock: Lock; at: number } | null = null;

/** The lock is remembered for a minute, so that strangers cannot use up the free database by asking again and again. */
export async function readLock(fresh = false): Promise<Lock | null> {
  if (!fresh && known && Date.now() - known.at < 60_000) return known.lock;
  const x = await redis<string | null>("GET", `${NAME}lock`);
  known = x ? { lock: JSON.parse(x) as Lock, at: Date.now() } : null;
  return known?.lock ?? null;
}
