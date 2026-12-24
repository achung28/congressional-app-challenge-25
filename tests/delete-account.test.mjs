// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { deleteAccountCall } from "../src/lib/delete-account.ts";

const lostAnswer = () => { throw new TypeError("Failed to fetch"); };
const says = (status, code) => () => { throw Object.assign(new Error("x"), { status, code }); };
// Answers the calls one after the other and counts them.
const server = (...answers) => { const call = async () => answers[call.n++](); call.n = 0; return call; };

test("a lost answer is tried once more, and a login that is gone means deleted", async () => {
  const call = server(lostAnswer, says(401, "unauthenticated"));
  await deleteAccountCall(call, { lost: false });
  assert.equal(call.n, 2);
  await deleteAccountCall(server(lostAnswer, () => ({ ok: true })), { lost: false });
});

test("the next tap still knows that an answer was lost", async () => {
  const state = { lost: false };
  await assert.rejects(deleteAccountCall(server(lostAnswer, lostAnswer), state), TypeError);
  await deleteAccountCall(server(says(401, "unauthenticated")), state);
});

test("a clear no is shown and not repeated", async () => {
  for (const [status, code] of [[401, "unauthenticated"], [401, "requires-recent-login"], [500, undefined]]) {
    const call = server(says(status, code));
    await assert.rejects(deleteAccountCall(call, { lost: false }));
    assert.equal(call.n, 1);
  }
  await assert.rejects(deleteAccountCall(server(lostAnswer, says(401, "requires-recent-login")), { lost: false }), { code: "requires-recent-login" });
});
