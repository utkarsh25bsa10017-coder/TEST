import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import test from "node:test";
import { DAYS, opens, ticket, valid, type Lock } from "../lib/lock.ts";

const make = (password: string): Lock => {
  const salt = randomBytes(16);
  return { salt: salt.toString("hex"), hash: scryptSync(password, salt, 32, { N: 2 ** 14, r: 8, p: 1 }).toString("hex"), secret: randomBytes(32).toString("hex") };
};
const lock = make("correct horse ₹");

test("only the right password opens the lock", async () => {
  assert.equal(await opens(lock, "correct horse ₹"), true);
  for (const x of ["", "correct horse", "Correct horse ₹", "correct horse ₹ "]) assert.equal(await opens(lock, x), false);
});

test("a ticket works until it runs out and cannot be changed or moved to another lock", () => {
  const now = Date.UTC(2026, 11, 28, 5);
  const t = ticket(lock, now);
  assert.equal(valid(lock, t, now), true);
  assert.equal(valid(lock, t, now + (DAYS * 86400 - 60) * 1000), true);
  assert.equal(valid(lock, t, now + (DAYS * 86400 + 60) * 1000), false);
  const [until, proof] = t.split(".");
  for (const x of [undefined, "", ".", t + "x", t + ".x", `${Number(until) + 1}.${proof}`, `${until}.`, `${until}.${proof.slice(0, -1)}`, `NaN.${proof}`, `-1.${proof}`, `1e99.${proof}`]) assert.equal(valid(lock, x, now), false, String(x));
  assert.equal(valid(make("correct horse ₹"), t, now), false);
});

test("a lock made by the bot on the Mac opens here", { skip: !process.env.BOT }, async () => {
  const out = execFileSync(`${process.env.BOT}/.venv/bin/python`, ["-c", "import json; from firm.site import lock; print(json.dumps(lock('नमस्ते Café 42')))"], { cwd: process.env.BOT, encoding: "utf8" });
  const made: Lock = JSON.parse(out);
  assert.equal(await opens(made, "नमस्ते Café 42"), true);
  assert.equal(await opens(made, "नमस्ते Cafe\u0301 42"), true);
  assert.equal(await opens(made, "नमस्ते Cafe 42"), false);
});
