// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { cameraStatusFor, clipCaption, firstStreakText, isLostAnswer, selfieState, sendWithRepeat, withTimeout } from "../src/lib/scan.ts";

const refused = Object.assign(new Error("You need to be friends"), { status: 400 });

test("tells a refused camera from a missing and a busy one", () => {
  assert.equal(cameraStatusFor("TypeError", false), "unsupported");
  assert.equal(cameraStatusFor("NotAllowedError", true), "denied");
  assert.equal(cameraStatusFor("NotFoundError", true), "none");
  assert.equal(cameraStatusFor("NotReadableError", true), "granted");
  assert.equal(cameraStatusFor("AbortError", true), "granted");
});

test("gives up when no answer comes in time", async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 20), /No answer in time/);
  assert.equal(await withTimeout(Promise.resolve(5), 20), 5);
});

test("repeats once after a lost answer, never after a real one", async () => {
  let calls = 0;
  const lostOnce = async () => { if (++calls === 1) throw new TypeError("Failed to fetch"); return "ok"; };
  assert.equal(await sendWithRepeat(lostOnce, 500, 1), "ok");
  assert.equal(calls, 2);

  calls = 0;
  await assert.rejects(sendWithRepeat(async () => { calls++; throw new TypeError("Failed to fetch"); }, 500, 1), TypeError);
  assert.equal(calls, 2);

  calls = 0;
  await assert.rejects(sendWithRepeat(async () => { calls++; throw refused; }, 500, 1), /friends/);
  assert.equal(calls, 1);
});

test("doesn't send again after the time limit", async () => {
  let calls = 0;
  await assert.rejects(sendWithRepeat(async () => { calls++; throw new TypeError("Failed to fetch"); }, 10, 40), /No answer in time/);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(calls, 1);
});

test("no status, or a time-out at the host, is a lost answer", () => {
  for (const status of [502, 503, 504]) assert.equal(isLostAnswer({ status }), true);
  for (const status of [401, 429, 500]) assert.equal(isLostAnswer({ status }), false);
  assert.equal(isLostAnswer(new TypeError("Failed to fetch")), true);
  assert.equal(isLostAnswer(refused), false);
});

test("a selfie that is in the meetup already counts as saved, another one doesn't", () => {
  assert.equal(selfieState(undefined, "a"), "free");
  assert.equal(selfieState("a", "a"), "saved");
  assert.equal(selfieState("b", "a"), "taken");
});

test("names a streak that ended", () => {
  assert.match(firstStreakText(true, 5), /^Your streak of 5 ended\. New streak: 1\./);
  assert.match(firstStreakText(true), /^New streak: 1\./);
  assert.match(firstStreakText(false), /to start a streak\.$/);
});

test("cuts a caption at 300 characters and keeps emojis whole", () => {
  assert.equal(clipCaption("a".repeat(300)).length, 300);
  assert.equal(clipCaption("a".repeat(301)).length, 300);
  assert.equal(clipCaption("a".repeat(299) + "\u{1F600}"), "a".repeat(299));
});
