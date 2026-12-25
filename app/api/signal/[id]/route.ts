import { find } from "@/lib/shelf";

/** The whole story of one signal. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const story = /^\d{4}-\d\d-\d\d-\d{1,3}$/.test(id) ? await find(`signal:${id}`) : null;
  return Response.json(story, { status: story ? 200 : 404, headers: { "Cache-Control": story ? "public, max-age=0, s-maxage=30" : "no-store" } });
}
