import type { Tone } from "@/lib/types";

const SHAPE: Record<string, string> = { good: "M3.5 8.5l3 3 6-7", warn: "M3.5 8h9", bad: "M4 4l8 8M12 4l-8 8" };

/** A result in words, with a mark so that the colour never stands alone. */
export function Verdict({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`verdict ${tone ?? ""}`}>
      {tone && (
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d={SHAPE[tone]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {children}
    </span>
  );
}
