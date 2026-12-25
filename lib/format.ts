/** Numbers, times and dates the way the site writes them. A word joiner keeps a minus sign next to its number. */

const MINUS = "\u2212\u2060";
const IN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** 500354 -> ₹5,00,354 */
export function rs(x: number): string {
  const n = Math.round(x);
  return `${n < 0 ? MINUS : ""}\u20b9${IN.format(Math.abs(n))}`;
}

/** The same with a plus sign for gains. */
export function rsSigned(x: number): string {
  return Math.round(x) > 0 ? `+\u2060${rs(x)}` : rs(x);
}

/** 1302213 -> ₹13.0 lakh */
export function rsShort(x: number): string {
  const a = Math.abs(x);
  const sign = x < 0 ? MINUS : "";
  if (a >= 99.95e5) return `${sign}\u20b9${(a / 1e7).toFixed(a >= 99.5e7 ? 0 : 1)} crore`;
  return a >= 1e5 ? `${sign}\u20b9${(a / 1e5).toFixed(1)} lakh` : rs(x);
}

/** The same for an axis or a round sum: 2500000 -> ₹25 lakh */
export const rsRound = (x: number): string => rsShort(x).replace(".0 ", " ");

/** 0.0899 -> 9.0% */
export function pct(x: number, digits = 0): string {
  const s = Math.abs(x * 100).toFixed(digits);
  return `${x < 0 && Number(s) !== 0 ? MINUS : ""}${Number(s).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export function pctSigned(x: number, digits = 0): string {
  return Number((x * 100).toFixed(digits)) > 0 ? `+\u2060${pct(x, digits)}` : pct(x, digits);
}

export function signed(x: number, digits = 1): string {
  const s = Math.abs(x).toFixed(digits);
  return Number(s) === 0 ? s : `${x < 0 ? MINUS : "+\u2060"}${s}`;
}

export function whole(x: number): string {
  return IN.format(Math.round(x));
}

/** "14:03" -> "2:03 pm" */
export function clock(x: string): string {
  const [h, m] = x.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}\u00a0${h < 12 ? "am" : "pm"}`;
}

/** Minutes since 9:15 -> "2:03 pm" */
export function clockAt(n: number): string {
  const t = 555 + n;
  return clock(`${Math.floor(t / 60)}:${t % 60}`);
}

/** "14:03" -> minutes since 9:15 */
export function minuteOf(x: string): number {
  const [h, m] = x.split(":").map(Number);
  return h * 60 + m - 555;
}

const parts = (x: string) => {
  const [y, m, d] = x.split("-").map(Number);
  return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
};

/** "2026-12-21" -> "21 Dec 2026" */
export function date(x: string): string {
  const { y, m, d } = parts(x);
  return `${d}\u00a0${MONTHS[m - 1].slice(0, 3)}\u00a0${y}`;
}

/** "2026-12-21" -> "Monday 21 December" */
export function longDate(x: string): string {
  const { m, d, w } = parts(x);
  return `${DAYS[w]} ${d}\u00a0${MONTHS[m - 1]}`;
}

/** "2026-12-28" -> "Mon 28 Dec" */
export function shortDay(x: string): string {
  const { m, d, w } = parts(x);
  return `${DAYS[w].slice(0, 3)} ${d}\u00a0${MONTHS[m - 1].slice(0, 3)}`;
}

/** Minutes since midnight -> "11:00 am" */
export const clockOf = (min: number): string => clock(`${Math.floor(min / 60)}:${min % 60}`);

/** A length of time for a countdown: "2 d 6 h", "5 h 12 min", "28:41" */
export function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const [d, h, m] = [Math.floor(s / 86400), Math.floor(s / 3600), Math.floor(s / 60)];
  if (d >= 2) return `${d}\u00a0d\u00a0${h % 24}\u00a0h`;
  if (h >= 1) return `${h}\u00a0h\u00a0${m % 60}\u00a0min`;
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Text from the bot or an AI seat, set like the rest of the page: "it's -5.6% at 3:10 pm" -> "it’s −5.6% at 3:10 pm." */
export function sentence(x: string): string {
  const y = x
    .trim()
    .replace(/(^|[\s(])-(?=\u20b9?\d)/g, `$1${MINUS}`)
    .replace(/(\w)'(?=\w)/g, "$1\u2019")
    .replace(/(\d) (?=[ap]m\b)/g, "$1\u00a0");
  return !y || /[.!?]["'\u201d\u2019)]?$/.test(y) ? y : `${y}.`;
}

export function count(n: number, one: string, many = `${one}s`): string {
  return `${whole(n)} ${n === 1 ? one : many}`;
}
