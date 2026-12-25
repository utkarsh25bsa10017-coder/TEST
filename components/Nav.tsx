"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", label: "Monitor" },
  { href: "/trades", label: "Trades" },
  { href: "/thirty", label: "30% test" },
  { href: "/algos", label: "Ten algos" },
  { href: "/rules", label: "Rules" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="top">
      <strong>Paper Firm</strong>
      <nav aria-label="Pages">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} aria-current={path === p.href ? "page" : undefined}>
            {p.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
