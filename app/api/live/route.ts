import { connection, type NextRequest } from "next/server";
import { COOKIE, valid } from "@/lib/lock";
import { reply } from "@/lib/reply";
import { linked, NAME, readLock, redis } from "@/lib/store";

/** What the bot last sent, for signed-in visitors only. */
export async function GET(req: NextRequest) {
  await connection();
  if (!linked()) return reply({ state: "unlinked" });
  try {
    const lock = await readLock();
    if (!lock) return reply({ state: "new" });
    if (!valid(lock, req.cookies.get(COOKIE)?.value, Date.now())) return reply({ state: "locked" });
    const [firm, bench] = await redis<(string | null)[]>("MGET", `${NAME}live`, `${NAME}bench`);
    return reply(`{"state":"ok","at":"${new Date().toISOString()}","firm":${firm ?? "null"},"bench":${bench ?? "null"}}`);
  } catch (e) {
    console.error("live:", e);
    return reply({ state: "down" }, 503);
  }
}
