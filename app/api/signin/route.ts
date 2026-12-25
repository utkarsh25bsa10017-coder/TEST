import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { COOKIE, DAYS, opens, ticket } from "@/lib/lock";
import { linked, NAME, readLock, redis } from "@/lib/store";

const WINDOW = 15 * 60;
const EACH = 10; // tries per visitor and quarter of an hour
const ALL = 30; // tries by everyone together. Low, because every try costs a few of the free database's commands

/** What this server has counted by itself. A flood is turned away here, so that it cannot use up the free database. */
let here = { slot: 0, all: 0, each: new Map<string, number>() };

/** Counts this try. False when there have been too many. */
async function allowed(who: string): Promise<boolean> {
  const slot = Math.floor(Date.now() / 1000 / WINDOW);
  if (here.slot !== slot) here = { slot, all: 0, each: new Map() };
  if (here.all >= ALL) return false;
  const n = (here.each.get(who) ?? 0) + 1;
  here.each.set(who, n);
  if (n > EACH) return false;
  here.all++;
  const tries = async (name: string) => {
    const key = `${NAME}tries:${name}:${slot}`;
    const count = await redis<number>("INCR", key);
    if (count === 1) await redis("EXPIRE", key, WINDOW);
    return count;
  };
  if ((await tries(who)) > EACH) return false;
  if ((await tries("all")) <= ALL) return true;
  here.all = ALL;
  return false;
}

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  const text = await req.text();
  let password: unknown;
  try {
    password = text.length < 2000 && (JSON.parse(text) as { password?: unknown }).password;
  } catch {
    password = null;
  }
  if (typeof password !== "string" || !password) return no("Type the password first.", 400);
  if (!linked()) return no("This site is not connected to the bot yet.", 409);
  try {
    const who = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim().slice(0, 64);
    if (!(await allowed(who))) return no("Too many tries. Wait 15 minutes, then try again.", 429);
    const lock = await readLock(true);
    if (!lock) return no("No password has been chosen yet. Run ./firm.sh --site on the Mac.", 409);
    if (!(await opens(lock, password))) return no("That is not the password.", 401);
    const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    res.cookies.set(COOKIE, ticket(lock, Date.now()), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400 });
    return res;
  } catch (e) {
    console.error("signin:", e);
    return no("The database did not answer. Try again in a minute.", 503);
  }
}
