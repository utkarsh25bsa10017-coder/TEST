import type { Snapshot } from "./types.ts";

/** Indian time, which has no summer time, as a day and the minutes since midnight. */
const IST = 5.5 * 3_600_000;
export function ist(ms: number): { day: string; min: number } {
  const t = new Date(ms + IST);
  return { day: t.toISOString().slice(0, 10), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}
/** The moment of a time on an Indian day. */
export const moment = (day: string, min: number) => Date.parse(`${day}T00:00:00Z`) - IST + min * 60_000;

export const OPENS = 9 * 60 + 15;
export const FIRST_CHECK = 11 * 60;
export const LAST_CHECK = 14 * 60;
/** 3:10 pm, when the firm sells everything. */
export const OVER = 15 * 60 + 10;
/** The bot reports every minute. In a meeting an answer can take a little longer. */
const SILENT = 240;

/** The trading day that is on, or the next one. The bot sends a list of them, because only it knows the holidays. */
export function upcoming(now: number, sessions: string[]): string {
  const known = sessions.find((d) => moment(d, OVER) > now);
  if (known) return known;
  for (let t = now; ; t += 86_400_000) {
    const { day } = ist(t);
    if (moment(day, OVER) > now && ![0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) return day;
  }
}

/** The next half-hour check after `now` on a trading day: for a new trade until 2:00 pm, for a sale until 3:10 pm. */
export function nextCheck(now: number, holding: boolean): number | null {
  const { min } = ist(now);
  const next = Math.max(FIRST_CHECK, (Math.floor(min / 30) + 1) * 30);
  if (next <= LAST_CHECK) return next;
  return holding && min < OVER ? Math.min(next, OVER) : null;
}

export type Health = { state: "running" | "trouble" | "silent" | "off" | "done"; since: string };

/** How the bot on the Mac is doing. It is only expected to run on a trading day until 3:10 pm. */
export function health(firm: Snapshot, now: number): Health {
  const since = firm.sent.slice(11, 16);
  const today = ist(now).day;
  if (firm.day?.date === today && firm.day.path && firm.day.path.c.length > OVER - OPENS) return { state: "done", since };
  if (!firm.running) return { state: "off", since };
  if ((now - Date.parse(firm.sent)) / 1000 > SILENT) return { state: ist(Date.parse(firm.sent)).day === today && ist(now).min < OVER ? "silent" : "off", since };
  return { state: firm.now?.fault ? "trouble" : "running", since };
}
