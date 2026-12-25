"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

/** The width a chart is shown at, so that its text keeps its size on every screen. */
export function useWidth(box: RefObject<HTMLElement | null>, first = 960): number {
  const [w, setW] = useState(first);
  // Measured before the first picture is shown, so that a new chart never appears at the wrong size.
  useLayoutEffect(() => {
    if (!box.current) return;
    const fit = (width: number) => setW(Math.max(240, Math.round(width)));
    fit(box.current.clientWidth);
    const o = new ResizeObserver(([e]) => fit(e.contentRect.width));
    o.observe(box.current);
    return () => o.disconnect();
  }, [box]);
  return w;
}

/** Round axis steps. */
export function nice(lo: number, hi: number, about: number): number[] {
  const raw = (hi - lo) / Math.max(1, about);
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * base).find((k) => k >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step / 1e6; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
  return out;
}
