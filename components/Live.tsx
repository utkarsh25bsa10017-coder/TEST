"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { ist } from "@/lib/session";
import type { State } from "@/lib/types";

type Seen = State & {
  /** How far this device's clock is behind the site's, in milliseconds. Zero unless it is clearly wrong. */
  behind: number;
  /** True when the last try to reach the site failed, so what is shown may be old. */
  failed: boolean;
};
const Context = createContext<Seen | null>(null);

export function useLive(): Seen {
  const x = useContext(Context);
  if (!x) throw new Error("useLive needs <LiveProvider>");
  return x;
}

const tick = (f: () => void) => {
  const t = setInterval(f, 1000);
  return () => clearInterval(t);
};
/** The time by the site's clock, to the second. */
export function useNow(): number {
  const { at, behind } = useLive();
  return useSyncExternalStore(
    tick,
    () => Math.floor((Date.now() + behind) / 1000) * 1000,
    () => Date.parse(at),
  );
}

/** An answer can be some seconds old, so only a big difference means that this device's clock is wrong. */
function lag(at: string): number {
  const off = Date.parse(at) - Date.now();
  return Math.abs(off) > 30_000 ? off : 0;
}

/** Milliseconds until the next look: every 15 seconds around market hours, and more often while the AI seats are deciding. */
function pause({ firm }: State, now: number): number | null {
  const { day, min } = ist(now);
  const market = firm.sessions.includes(day) && min >= 8 * 60 && min < 16 * 60;
  if (document.hidden) return market ? 60_000 : null; // the title of the tab stays up to date
  return !market ? 120_000 : firm.running && firm.now?.at && firm.now.stage ? 5_000 : 15_000;
}

/** Keeps the bot's state up to date while the page is open. */
export function LiveProvider({ first, children }: { first: State; children: React.ReactNode }) {
  const [seen, setSeen] = useState<Seen>({ ...first, behind: 0, failed: false });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let turn = 0;
    let state = first;
    const look = async () => {
      clearTimeout(timer);
      const mine = ++turn;
      try {
        const r = await fetch("/api/state", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error(String(r.status));
        const got = (await r.json()) as State;
        if (mine !== turn) return;
        state = got;
        setSeen({ ...got, behind: lag(got.at), failed: false });
      } catch {
        if (mine !== turn) return;
        setSeen((old) => ({ ...old, failed: true }));
      }
      const next = pause(state, Date.now() + lag(state.at));
      if (next) timer = setTimeout(() => void look(), next);
    };
    const back = () => !document.hidden && void look();
    timer = setTimeout(() => void look(), 0);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => {
      turn = -1;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
    };
  }, [first]);
  return <Context value={seen}>{children}</Context>;
}
