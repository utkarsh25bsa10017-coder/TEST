import { createPublicKey, verify, type KeyObject } from "node:crypto";

/** The public half of the bot's key. The other half never leaves its owner's Mac, so nobody else can send this site anything. */
const BOT = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: "EzLkVcJfXkjyhNOKjIOA-_JXRO-gtFpgzmVHAR_BFX0" }, format: "jwk" });
/** Older messages are refused, so that a copy of one is worth nothing. */
const FRESH = 5 * 60_000;

export type Check = "ok" | "stranger" | "clock";

/** Did the bot send this just now? Must match sign() in optfirm/web.py. */
export function fromBot(body: Uint8Array, time: string | null, signature: string | null, now = Date.now(), key: KeyObject = BOT): Check {
  if (!time || !signature || !/^\d{13}$/.test(time)) return "stranger";
  if (!verify(null, Buffer.concat([Buffer.from(`${time}\n`), body]), key, Buffer.from(signature, "base64"))) return "stranger";
  return Math.abs(now - Number(time)) <= FRESH ? "ok" : "clock";
}
