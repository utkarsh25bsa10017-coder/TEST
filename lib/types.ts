/** What the bot on the owner's Mac sends (firm/site.py). Minutes count from 9:15 am. */

export type BookId = "firm" | "copy" | "chase";
export type Tone = "good" | "warn" | "bad" | null;

export type Book = {
  state: "none" | "review" | "waiting" | "open" | "closed";
  lots?: number;
  why?: string;
  p_in?: number;
  in?: string;
  p_out?: number;
  out?: string;
  cost?: number;
  fees?: number;
  net?: number;
};

export type Signal = {
  id: string;
  day: string;
  at: string;
  i: number;
  end: number | null;
  why_out: string;
  side: number;
  strike: number | null;
  expiry: string;
  lot: number | null;
  ret?: number | null;
  met: boolean;
  books: Record<BookId, Book>;
};

/** Distances from the day's open, in thousandths of a percent. */
export type Path = { open?: number; c: number[]; lo: number[]; hi: number[] };

export type Answer = {
  chance_of_profit?: number;
  points?: string[];
  biggest_risk?: string;
  event_risk?: string;
  summary?: string;
  disagreement?: string;
  size?: string;
  decision?: string;
  reason?: string;
  watch_for?: string;
};
export type Answers = Record<string, Answer>;

export type Meeting = { answers: Answers; size: number; failed?: string; began: string; ended: string; planned_lots: number };
export type Review = {
  auditor?: { rules_followed: boolean; what_happened: string; luck_or_skill: string; lesson: string };
  ceo?: { instruction: string; note_to_owner: string };
  failed?: string;
};

export type Story = Signal & {
  rules: { rule: string; passed: boolean; detail: string }[];
  size_why?: string | null;
  meeting: Meeting | null;
  review: Review | null;
  last: { price: number; at: string } | null;
  track: number[];
  path?: Path | null;
};

export type Account = {
  start: number;
  equity: number;
  peak: number;
  trades: number;
  won: number;
  broke: number;
  hits: number;
  weeks: [string, number][];
  line: [string, number][];
};

export type Grade = { id: "trial" | "full" | "bench"; word: string; why: string };
export type Limits = { trial: number; full: number; one_lot: number; day_loss: number; half_at: number; stop_at: number; chase: number };
export type Said = { tone: Tone; head: string; text: string[]; of: string; more: string[] };
export type Day = { date: string; path?: Path | null; signals: Story[] };

export type Now = {
  day: string;
  stage: string;
  at?: string;
  index?: number;
  open?: number;
  below?: number;
  above?: number;
  next?: { at: string; below: number; above: number } | null;
};

export type Snapshot = {
  v: 1;
  sent: string;
  running: boolean;
  session: boolean;
  next: string;
  start: string;
  capital: number;
  days: number;
  now: Now | null;
  heard: Answers;
  day: Day | null;
  accounts: Record<BookId, Account>;
  grade: Grade;
  ai: { on: boolean; decided: number; effect: number; failed: number };
  limits: Limits & { cut: string };
  signals: Signal[];
  missed: [string, string][];
  seats: Record<string, Said>;
};

export type AlgoTrade = { side: number; in: string; p_in: number; out: string | null; p_out: number; why: string; gross: number; net: number };
export type Bench = {
  v: 1;
  sent: string;
  running: boolean;
  now: { day: string; at: string; nifty: number; trades: Record<string, AlgoTrade[]> } | null;
  last: { day: string; trades: Record<string, AlgoTrade[]> } | null;
  start: string;
  days: number;
  total: Record<string, { trades: number; won: number; gross: number; net: number }>;
};

export type LiveReply =
  | { state: "unlinked" | "new" | "locked" | "down" }
  | { state: "ok"; at: string; firm: Snapshot | null; bench: Bench | null };

export type Rehearsal = {
  made: string;
  day: Day;
  accounts: Record<BookId, Account>;
  seats: Record<string, Said>;
  signals: Signal[];
  capital: number;
  grade: Grade;
  limits: Limits & { cut: string };
  start: string;
};

export type Seat = { id: string; title: string; boss: string; kind: "ai" | "code"; duty: string; sees: string[] };

export type Summary = {
  trades: number;
  from: string;
  to: string;
  average: number;
  lo: number;
  hi: number;
  lo99: number;
  hi99: number;
  won: number;
  win: number;
  loss: number;
  best: number;
  worst: number;
  without_best: number;
};

export type Evidence = {
  rule: {
    from: string;
    to: string;
    sessions: number;
    target: number;
    capital: number;
    best: number;
    weeks: string[];
    trades: [string, number, number][];
    all: Summary;
    sealed: Summary & { since: string };
    table: { stake: number; weeks: number; hits: number; best_week: number; worst_week: number; end: number; end_without_best: number; fall: number; broke_week: number | null }[];
    grade: Grade;
  };
  tested: [string, string, string, string][];
  algos: {
    from: string;
    to: string;
    sessions: number;
    split: string;
    cost: number;
    cost_points: number;
    best: string;
    passed: boolean;
    judge: { mean: number; lo: number; hi: number };
    /** Points made before costs by a coin flip every morning, for comparison. */
    coin: number;
    /** Days on which the trained model was tested. It learned from the ones before. */
    model_days: number;
    dates: string[];
    rows: { name: string; about: string; per_day: number; won: number; gross: number; net: number; year: number; year_first: number; year_last: number; line: number[] }[];
  };
  org: Seat[];
  limits: Limits;
};
