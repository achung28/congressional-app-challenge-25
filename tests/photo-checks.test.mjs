// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { imgbbAtFault, isPhoto } from "../src/lib/server/photo-checks.ts";

const b64 = (x) => Buffer.from(x, "latin1").toString("base64");

test("looks at the first bytes, not at the label", () => {
  assert.equal(isPhoto(b64("\xff\xd8\xff\xe0" + "x".repeat(40))), true);
  assert.equal(isPhoto(b64("\x89PNG\r\n\x1a\n" + "x".repeat(40))), true);
  assert.equal(isPhoto(b64("RIFF\x10\x00\x00\x00WEBPVP8 ")), true);
  for (const bad of ["hello, this is a text", "<svg xmlns='x'></svg>", "GIF89a.........", "RIFF\x10\x00\x00\x00WAVEfmt ", ""]) assert.equal(isPhoto(b64(bad)), false, bad);
});

test("gives the daily try back only when imgbb or the key failed", () => {
  assert.equal(imgbbAtFault(400, "Invalid API v1 key."), true);
  for (const status of [401, 403, 429, 500, 503]) assert.equal(imgbbAtFault(status, ""), true);
  assert.equal(imgbbAtFault(400, "Invalid base64 string."), false);
  assert.equal(imgbbAtFault(400, "File too big"), false);
  assert.equal(imgbbAtFault(200, ""), false);
});
