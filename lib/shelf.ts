import "server-only";
import { getCache } from "@vercel/functions";

/**
 * Where the bot's newest messages are kept: Vercel's own cache, which needs no setup and survives new versions of the site.
 * It may forget what nobody has asked for in a while. That does no harm, because the bot sends everything again when it runs.
 */
const shelf = () => getCache({ namespace: "paperfirm" });
const DAYS = 90 * 86400;

export async function find(key: string): Promise<unknown> {
  return (await shelf().get(key)) ?? null;
}

/** The cache reports no errors, so this reads back what it wrote. False when it was not kept. */
export async function keep(key: string, value: unknown): Promise<boolean> {
  await shelf().set(key, value, { ttl: DAYS, name: `paperfirm ${key}` });
  return JSON.stringify(await find(key)) === JSON.stringify(value);
}
