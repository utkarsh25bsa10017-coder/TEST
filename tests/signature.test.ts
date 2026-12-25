import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import test from "node:test";
import { fromBot } from "../lib/signature.ts";

// Signed by optfirm/web.py. The same example is in the bot's tests.
const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: "A6EHv_POEL4dcN0Y50vAmWfk1jCbpQ1fHdyGZBJVMbg" }, format: "jwk" });
const time = "1798430400000";
const bytes = (x: string) => new TextEncoder().encode(x);
const text = '{"firm":"₹5,00,000"}';
const body = bytes(text);
const good = "QWKKlJDMZxW+tEyUSw+hAEr5tWBZEj4FKEQ8jhYdwhOJlz6QXf5MVH5wLdvZOz8rjKU6kmWbdsSr56YZQ1Z4BQ==";
const now = Number(time) + 2000;

test("only the owner's Mac can send", () => {
  assert.equal(fromBot(body, time, good, now, key), "ok");
  assert.equal(fromBot(body, time, good, now), "stranger"); // the real site trusts another key
  assert.equal(fromBot(bytes(text.replace("5", "6")), time, good, now, key), "stranger");
  assert.equal(fromBot(body, String(now), good, now, key), "stranger");
  for (const bad of ["", "x", good.slice(4), null]) assert.equal(fromBot(body, time, bad, now, key), "stranger");
});

test("an old message cannot be sent again", () => {
  assert.equal(fromBot(body, time, good, now + 6 * 60_000, key), "clock");
  assert.equal(fromBot(body, time, good, now - 6 * 60_000, key), "clock");
});
