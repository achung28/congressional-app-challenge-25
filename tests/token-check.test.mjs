// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { checkIdToken } from "../src/lib/server/token-check.ts";

const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${part({ alg: "RS256" })}.${part({ sub: "a" })}.x`;
const failing = (code, message = "x") => ({ verifyIdToken: async () => { throw Object.assign(new Error(message), { code }); } });
const lines = (t) => { const seen = []; t.mock.method(console, "warn", (x) => seen.push(x)); return seen; };

test("asks Firebase to refuse deleted, disabled and revoked logins too", async () => {
  let args;
  const user = await checkIdToken({ verifyIdToken: async (...a) => ((args = a), { uid: "a" }) }, token);
  assert.equal(user.uid, "a");
  assert.deepEqual(args, [token, true]);
});

test("a bad, old or deleted sign-in is refused, with its code in the log and never the token", async (t) => {
  const seen = lines(t);
  for (const code of ["auth/user-not-found", "auth/user-disabled", "auth/id-token-revoked", "auth/id-token-expired", "auth/argument-error"]) {
    assert.equal(await checkIdToken(failing(code), token), null);
    assert.ok(seen.at(-1).includes(code) && !seen.at(-1).includes(token));
  }
  assert.equal(await checkIdToken(failing("auth/argument-error", 'Firebase ID token has incorrect "aud" (audience) claim.'), token), null);
  assert.match(seen.at(-1), /FIREBASE_SERVICE_ACCOUNT/);
});

test("rubbish is refused without asking Firebase", async () => {
  for (const bad of ["abc", "a.b.c", `${part({})}.${part(null)}.x`, `${part({})}.!!.x`]) assert.equal(await checkIdToken(failing("never asked"), bad), null);
});

test("a problem on our side is not 'please sign in again'", async () => {
  await assert.rejects(checkIdToken(failing("app/invalid-credential"), token));
  await assert.rejects(checkIdToken(failing("auth/internal-error"), token));
  await assert.rejects(checkIdToken(failing("auth/argument-error", "Error fetching public keys for Google certs: getaddrinfo"), token));
  await assert.rejects(checkIdToken(failing("auth/argument-error", "Error while making request: connect ECONNREFUSED 127.0.0.1:9. Error code: ECONNREFUSED"), token));
});
