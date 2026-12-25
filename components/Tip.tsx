"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Point, type RefObject } from "react";

/** A finger that has moved this many pixels sideways is dragging. */
const DRAG = 8;

/**
 * What someone points at in a chart. A mouse only has to be there. A finger has to tap or drag sideways,
 * because a finger that moves up or down is scrolling past the chart, and that must not change anything.
 */
export function usePointer(box: RefObject<HTMLElement | null>, find: (x: number) => number, pick?: (i: number) => void) {
  const [at, setAt] = useState<number | null>(null);
  const finger = useRef<{ x: number; drags: boolean } | null>(null);

  // After a tap the readout stays until the next tap somewhere else.
  useEffect(() => {
    if (at === null) return;
    const elsewhere = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setAt(null);
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [at, box]);

  const choose = (e: Point, chosen: boolean) => {
    const i = find(e.clientX - box.current!.getBoundingClientRect().left);
    setAt(i);
    if (chosen) pick?.(i);
  };
  const on = {
    onPointerDown: (e: Point<SVGSVGElement>) => {
      if (e.pointerType !== "mouse") {
        finger.current = { x: e.clientX, drags: false };
        return;
      }
      if (pick) e.currentTarget.setPointerCapture(e.pointerId);
      choose(e, true);
    },
    onPointerMove: (e: Point) => {
      const f = finger.current;
      if (f) f.drags ||= Math.abs(e.clientX - f.x) > DRAG;
      if (e.pointerType === "mouse" || f?.drags) choose(e, e.buttons > 0);
    },
    onPointerUp: (e: Point) => {
      const f = finger.current;
      finger.current = null;
      if (f && !f.drags) choose(e, true);
      if (f && pick) setAt(null); // the page itself describes the chosen minute
    },
    onPointerCancel: () => {
      finger.current = null;
      setAt(null);
    },
    onPointerLeave: (e: Point) => {
      if (e.pointerType === "mouse") setAt(null);
    },
  };
  return [at, on] as const;
}

/** The readout beside the pointer at `x`. It stays inside the chart, however narrow that is. */
export function Tip({ x, gap = 12, top, width, children }: { x: number; gap?: number; top: number; width: number; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const own = box.current!.offsetWidth;
    const left = x + gap + own <= width ? x + gap : x - 12 - own;
    box.current!.style.left = `${Math.max(0, Math.min(width - own, left))}px`;
  });
  return (
    <div className="tip" ref={box} style={{ top }}>
      {children}
    </div>
  );
}
