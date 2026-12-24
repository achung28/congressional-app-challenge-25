// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { signedInCall } from "../src/lib/signed-in-call.ts";

const ok = { status: 200 }, refused = { status: 401, code: "unauthenticated" };
// Answers in turn; an error is thrown. Notes which calls asked for a fresh token and how often the sign-in was ended.
const run = async (...answers) => {
  const seen = { fresh: [], ended: 0 };
  const send = async (fresh) => {
    const a = answers[seen.fresh.push(fresh) - 1];
    if (a instanceof Error) throw a;
    return a;
  };
  seen.result = await signedInCall(send, async () => { seen.ended++; }).catch((e) => e);
  return seen;
};
const err = (code) => Object.assign(new Error(code), { code });

test("a good answer or another error is passed on after one call", async () => {
  for (const a of [ok, { status: 403, code: "email-not-verified" }, { status: 500 }, { status: 401, code: "requires-recent-login" }]) {
    assert.deepEqual(await run(a), { fresh: [false], ended: 0, result: a });
  }
});

test("a refused sign-in is tried once more with a fresh token", async () => {
  assert.deepEqual(await run(refused, ok), { fresh: [false, true], ended: 0, result: ok });
});

test("refused twice, or no fresh token to be had, ends the sign-in", async () => {
  assert.deepEqual(await run(refused, refused), { fresh: [false, true], ended: 1, result: refused });
  for (const code of ["auth/user-token-expired", "auth/user-not-found"]) assert.deepEqual(await run(refused, err(code)), { fresh: [false, true], ended: 1, result: refused });
});

test("a lost connection never signs anyone out", async () => {
  for (const answers of [[err("auth/network-request-failed")], [refused, err("auth/network-request-failed")], [refused, new TypeError("Failed to fetch")]]) {
    const seen = await run(...answers);
    assert.equal(seen.ended, 0);
    assert.equal(seen.result, answers.at(-1));
  }
});
