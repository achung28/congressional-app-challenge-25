// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { clearlyRefused, saveNewProfile, stillMissing } from "../src/lib/save-profile.ts";
import { withTimeout } from "../src/lib/loading.ts";

const err = (status) => Object.assign(new Error("x"), { status });
// Answers in turn: an error is thrown, anything else is a good answer.
const server = (...answers) => {
  const send = async () => {
    const a = answers[send.calls++];
    if (a instanceof Error) throw a;
    return a;
  };
  send.calls = 0;
  return send;
};

test("only 400 and 409 are a clear refusal, so only they may remove the login", () => {
  assert.equal(clearlyRefused(err(400)), true);
  assert.equal(clearlyRefused(err(409)), true);
  for (const e of [err(500), err(504), err(401), err(429), new TypeError("Failed to fetch"), null, undefined]) {
    assert.equal(clearlyRefused(e), false);
  }
});

test("a lost answer is repeated once and then counts as saved", async () => {
  const send = server(new TypeError("Failed to fetch"), {});
  assert.deepEqual(await saveNewProfile(send), { ok: true });
  assert.equal(send.calls, 2);
});

test("a taken name is not repeated", async () => {
  const taken = err(409);
  const send = server(taken, {});
  assert.deepEqual(await saveNewProfile(send), { ok: false, refused: true, error: taken });
  assert.equal(send.calls, 1);
});

test("a server that never answers ends as open too, after two tries", async () => {
  let calls = 0;
  const result = await saveNewProfile(() => withTimeout(new Promise(() => { calls++; }), 10));
  assert.deepEqual([result.ok, result.refused, calls], [false, false, 2]);
});

test("a profile that another tab is still saving is not missing", async () => {
  const looks = (...answers) => () => Promise.resolve(answers.shift());
  assert.equal(await stillMissing(looks(true, false), 1), false);
  assert.equal(await stillMissing(looks(true, true), 1), true);
  assert.equal(await stillMissing(looks(false), 1), false);
});

test("two failures in a row leave it open whether the profile was saved", async () => {
  const send = server(new TypeError("Failed to fetch"), err(504), {});
  const result = await saveNewProfile(send);
  assert.equal(result.ok, false);
  assert.equal(result.refused, false);
  assert.equal(send.calls, 2);
});
