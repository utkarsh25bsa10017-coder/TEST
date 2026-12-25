import { createHmac, scrypt, timingSafeEqual } from "node:crypto";

/** Made on the owner's Mac (firm/site.py). Only a scrambled form of the password is stored. */
export type Lock = { salt: string; hash: string; secret: string };

export const COOKIE = "paperfirm";
export const DAYS = 90;

/** Is this the owner's password? The settings must match SCRYPT in firm/site.py. */
export function opens(lock: Lock, password: string): Promise<boolean> {
  const want = Buffer.from(lock.hash, "hex");
  return new Promise((ok, no) =>
    scrypt(password.normalize("NFC"), Buffer.from(lock.salt, "hex"), want.length, { N: 2 ** 14, r: 8, p: 1 }, (e, got) => (e ? no(e) : ok(timingSafeEqual(got, want)))),
  );
}

const sign = (lock: Lock, until: string) => createHmac("sha256", Buffer.from(lock.secret, "hex")).update(`view ${until}`).digest("base64url");

/** What a signed-in browser keeps: when it runs out, and proof that this site issued it. */
export function ticket(lock: Lock, now: number): string {
  const until = String(Math.floor(now / 1000) + DAYS * 86400);
  return `${until}.${sign(lock, until)}`;
}

export function valid(lock: Lock, value: string | undefined, now: number): boolean {
  const [until, proof, more] = (value ?? "").split(".");
  if (!/^\d{1,12}$/.test(until) || !proof || more !== undefined || Number(until) * 1000 < now) return false;
  const a = Buffer.from(proof);
  const b = Buffer.from(sign(lock, until));
  return a.length === b.length && timingSafeEqual(a, b);
}
