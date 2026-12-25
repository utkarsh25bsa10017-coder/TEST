import { keep } from "@/lib/shelf";
import { fromBot } from "@/lib/signature";

const KEYS = /^(firm|bench|signal:\d{4}-\d\d-\d\d-\d{1,3})$/;
const MOST = 4_000_000; // bytes

const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** The bot on its owner's Mac sends its newest state here. Everyone else is turned away before anything is stored. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? MOST + 1) > MOST) return answer(413);
  const body = new Uint8Array(await req.arrayBuffer());
  const who = fromBot(body, req.headers.get("x-time"), req.headers.get("x-signature"));
  if (who !== "ok") return answer(who === "clock" ? 408 : 401);
  const items = Object.entries(JSON.parse(new TextDecoder().decode(body)) as Record<string, unknown>);
  if (!items.every(([key]) => KEYS.test(key))) return answer(400);
  const kept = await Promise.all(items.map(([key, value]) => keep(key, value)));
  return answer(kept.every(Boolean) ? 200 : 503);
}
