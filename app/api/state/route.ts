import { connection } from "next/server";
import { find } from "@/lib/shelf";

/** What the bot last sent. Vercel's network keeps each answer for a few seconds, so many visitors cost no more than one. */
export async function GET() {
  await connection();
  const [firm, bench] = await Promise.all([find("firm"), find("bench")]);
  return Response.json({ at: new Date().toISOString(), firm, bench }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } });
}
