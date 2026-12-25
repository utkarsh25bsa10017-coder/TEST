import type { NextRequest } from "next/server";
import { COOKIE, valid } from "@/lib/lock";
import { reply } from "@/lib/reply";
import { linked, NAME, readLock, redis } from "@/lib/store";

/** The whole story of one live signal, for signed-in visitors only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{4}-\d\d-\d\d-\d{1,3}$/.test(id) || !linked()) return reply({ error: "not found" }, 404);
  try {
    const lock = await readLock();
    if (!lock || !valid(lock, req.cookies.get(COOKIE)?.value, Date.now())) return reply({ error: "sign in first" }, 401);
    const story = await redis<string | null>("HGET", `${NAME}signals`, id);
    return story ? reply(story) : reply({ error: "not found" }, 404);
  } catch (e) {
    console.error("signal:", e);
    return reply({ error: "no answer from the database" }, 503);
  }
}
