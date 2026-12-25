"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MEMBER } from "@/lib/member";
import type { Bench, LiveReply, Snapshot } from "@/lib/types";

type State = "loading" | LiveReply["state"];
export type LiveValue = {
  state: State;
  firm: Snapshot | null;
  bench: Bench | null;
  /** Minutes since the firm, and the ten algos, last sent something. */
  age: number;
  benchAge: number;
  /** True when the last try to reach this site failed, so what is shown may be old. */
  stale: boolean;
  reload: () => Promise<State>;
  signOut: () => Promise<void>;
};

const Context = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const v = useContext(Context);
  if (!v) throw new Error("useLive needs <LiveProvider>");
  return v;
}

function remember(state: State) {
  try {
    if (state === "ok") localStorage.setItem(MEMBER, "1");
    else if (state !== "down") localStorage.removeItem(MEMBER);
  } catch {
    // private browsing: the live view still works, it only shows up a moment later
  }
}

const SECOND = 1000;
const NOTHING = { state: "loading" as State, firm: null, bench: null, age: 0, benchAge: 0, stale: false };
/** How soon to ask again. Nobody is asked while the tab is hidden. */
function wait(state: State, firm: Snapshot | null, age: number): number | null {
  if (state === "down" || state === "loading") return 30 * SECOND;
  if (state !== "ok") return null;
  if (firm?.running && age < 10) return firm.now?.stage ? 8 * SECOND : 20 * SECOND;
  return firm?.session ? 60 * SECOND : 300 * SECOND;
}

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const [seen, setSeen] = useState<Omit<LiveValue, "reload" | "signOut">>(NOTHING);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const again = useRef<() => void>(() => undefined);
  const turn = useRef(0);

  const reload = useCallback(async (): Promise<State> => {
    clearTimeout(timer.current);
    const mine = ++turn.current;
    let got: LiveReply = { state: "down" };
    try {
      const r = await fetch("/api/live", { cache: "no-store", signal: AbortSignal.timeout(15 * SECOND) });
      got = (await r.json()) as LiveReply;
    } catch {
      // offline, or the site is being redeployed
    }
    if (mine !== turn.current) return got.state; // a newer question is on its way, for example after signing out
    remember(got.state);
    const since = (x: { sent: string } | null) => (got.state === "ok" && x ? Math.max(0, (Date.parse(got.at) - Date.parse(x.sent)) / 60000) : 0);
    const age = got.state === "ok" ? since(got.firm) : 0;
    setSeen((old) => {
      if (got.state === "ok") return { state: "ok", firm: got.firm, bench: got.bench, age, benchAge: since(got.bench), stale: false };
      if (got.state === "down" && old.state === "ok") return { ...old, stale: true }; // keep showing the last good answer
      return { ...NOTHING, state: got.state, stale: got.state === "down" };
    });
    const next = wait(got.state, got.state === "ok" ? got.firm : null, age);
    if (next) timer.current = setTimeout(() => again.current(), next);
    return got.state;
  }, []);

  useEffect(() => {
    again.current = () => void (document.hidden ? undefined : reload());
    const back = () => !document.hidden && void reload();
    const first = setTimeout(() => void reload(), 0);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => {
      clearTimeout(first);
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
    };
  }, [reload]);

  useLayoutEffect(() => {
    if (seen.state !== "loading") delete document.documentElement.dataset.member; // see the script in app/layout.tsx
  }, [seen.state]);

  const signOut = useCallback(async () => {
    await fetch("/api/signout", { method: "POST" }).catch(() => undefined);
    await reload();
  }, [reload]);

  const value = useMemo(() => ({ ...seen, reload, signOut }), [seen, reload, signOut]);
  return <Context value={value}>{children}</Context>;
}
