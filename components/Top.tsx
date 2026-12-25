"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLive } from "./Live";
import { Rosette } from "./Rosette";

const PAGES = [
  { href: "/", label: "Today" },
  { href: "/trades", label: "Trades" },
  { href: "/firm", label: "The firm" },
  { href: "/thirty", label: "30% test" },
  { href: "/algos", label: "Ten algos" },
];

export function Top() {
  const path = usePathname();
  const { state, signOut } = useLive();
  return (
    <header className="top">
      <div className="top-row">
        <Link className="brand" href="/">
          <Rosette />
          Paper Firm
        </Link>
        <nav className="nav" aria-label="Pages">
          {PAGES.map((p) => (
            <Link key={p.href} href={p.href} aria-current={path === p.href ? "page" : undefined}>
              {p.label}
            </Link>
          ))}
        </nav>
        <div className="door">
          {state === "ok" ? (
            <button type="button" className="quiet" onClick={() => void signOut()}>
              Sign out
            </button>
          ) : state === "loading" ? null : (
            <Link className="quiet" href="/signin" aria-current={path === "/signin" ? "page" : undefined}>
              Sign in
            </Link>
          )}
        </div>
      </div>
      <div className="weave" aria-hidden="true" />
    </header>
  );
}
