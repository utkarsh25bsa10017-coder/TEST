import { connection } from "next/server";
import { readState } from "@/lib/state";

/** The newest state of the bot. Vercel's network keeps each answer for a few seconds, so many visitors cost no more than one. */
export async function GET() {
  await connection();
  return Response.json(await readState(), { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } });
}
