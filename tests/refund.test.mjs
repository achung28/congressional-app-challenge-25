// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import OpenAI from "openai";
import { refundable } from "../src/lib/server/refund.ts";

const api = (status) => OpenAI.APIError.generate(status, { message: "x" }, "x", new Headers());

test("gives the try back for 5xx, 429, connection errors and AI not set up", () => {
  assert.equal(refundable(api(500)), true);
  assert.equal(refundable(api(503)), true);
  assert.equal(refundable(api(429)), true);
  assert.equal(refundable(new OpenAI.APIConnectionError({ message: "down" })), true);
  assert.equal(refundable(Object.assign(new Error("x"), { status: 503, code: "ai-not-configured" })), true);
});

test("keeps the try for bad requests, unreadable answers and our own 502", () => {
  assert.equal(refundable(api(400)), false);
  assert.equal(refundable(api(401)), false);
  assert.equal(refundable(new SyntaxError("Unexpected token")), false);
  assert.equal(refundable(Object.assign(new Error("Failed to generate caption."), { status: 502 })), false);
  assert.equal(refundable(null), false);
});
