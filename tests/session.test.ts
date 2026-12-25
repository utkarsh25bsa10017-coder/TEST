import assert from "node:assert/strict";
import test from "node:test";
import { clockOf } from "../lib/format.ts";
import { health, ist, moment, nextCheck, upcoming } from "../lib/session.ts";
import type { Snapshot } from "../lib/types.ts";

const DAY = "2026-12-28";
const at = (time: string, day = DAY) => Date.parse(`${day}T${time}:00+05:30`);
const list = ["2026-12-28", "2026-12-29", "2026-12-31"]; // pretend that the 30th is a holiday

test("Indian time, wherever the visitor is", () => {
  assert.deepEqual(ist(at("00:10")), { day: DAY, min: 10 });
  assert.deepEqual(ist(at("23:59")), { day: DAY, min: 1439 });
  assert.equal(moment(DAY, 660), at("11:00"));
});

test("the next session", () => {
  assert.equal(upcoming(at("03:00", "2026-12-26"), list), DAY); // a Saturday
  assert.equal(upcoming(at("09:00"), list), DAY);
  assert.equal(upcoming(at("15:09"), list), DAY);
  assert.equal(upcoming(at("15:10"), list), "2026-12-29");
  assert.equal(upcoming(at("16:00", "2026-12-29"), list), "2026-12-31"); // the bot knows the holiday
  assert.equal(upcoming(at("12:00", "2027-01-08"), list), "2027-01-08"); // an old list: weekdays
  assert.equal(upcoming(at("16:00", "2027-01-08"), list), "2027-01-11");
});

test("the next check", () => {
  const say = (time: string, holding = false) => {
    const n = nextCheck(at(time), holding);
    return n === null ? null : clockOf(n).replace("\u00a0", " ");
  };
  assert.deepEqual([say("08:00"), say("10:59"), say("11:00"), say("11:29"), say("13:59")], ["11:00 am", "11:00 am", "11:30 am", "11:30 am", "2:00 pm"]);
  assert.deepEqual([say("14:00"), say("14:00", true), say("14:45", true), say("15:01", true), say("15:10", true)], [null, "2:30 pm", "3:00 pm", "3:10 pm", null]);
});

test("how the bot is doing", () => {
  const firm = (x: object) => ({ running: true, sent: `${DAY}T12:00:30+05:30`, now: { day: DAY, stage: "", at: "12:00" }, day: { date: DAY, path: { c: Array(165) }, signals: [] }, ...x }) as unknown as Snapshot;
  const say = (x: object, now = at("12:01")) => health(firm(x), now).state;
  assert.equal(say({}), "running");
  assert.equal(say({}, at("12:06")), "silent"); // no word for more than four minutes
  assert.equal(say({}, at("15:30")), "off"); // the session is over anyway
  assert.equal(say({}, at("09:30", "2026-12-29")), "off");
  assert.equal(say({ running: false }), "off");
  assert.equal(say({ now: { day: DAY, stage: "", at: "11:40", fault: "No internet. The firm tries again every minute" } }), "trouble");
  assert.equal(say({ now: { day: DAY, stage: "The firm is starting" }, day: { date: DAY, path: null, signals: [] } }), "running");
  assert.equal(say({ running: false, day: { date: DAY, path: { c: Array(356) }, signals: [] } }, at("15:12")), "done");
  assert.equal(say({ running: false, day: { date: DAY, path: { c: Array(356) }, signals: [] } }, at("09:00", "2026-12-29")), "off");
});
