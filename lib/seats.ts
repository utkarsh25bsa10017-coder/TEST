import evidence from "@/data/evidence.json";
import type { Answer, Evidence, Seat, Tone } from "./types";

const org = (evidence as unknown as Evidence).org;
export const SEATS: Record<string, Seat> = Object.fromEntries(org.map((s) => [s.id, s]));

/** The share of tested trades that made money, which every analyst starts from. */
export const USUAL = 35;

const WORDS: Record<string, { tone: Tone; word: string }> = {
  full: { tone: "good", word: "Full size" },
  half: { tone: "warn", word: "Half size" },
  skip: { tone: "bad", word: "Skip" },
  approve: { tone: "good", word: "Approved" },
  halve: { tone: "warn", word: "Halved" },
  veto: { tone: "bad", word: "Vetoed" },
};
export const verdict = (a: Answer) => WORDS[a.size ?? a.decision ?? ""] ?? null;
