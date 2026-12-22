// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { coord, geoMask, uncoord } from "../src/lib/server/qr-geo.ts";

const places = [51.50073, -0.12463, -33.8568, 151.2153, 0, 90, -90, 180, -180];
const nonces = Array.from({ length: 500 }, (_, i) => `one-time-${i}`);
const near = (a, b) => Math.abs(a - b) < 0.01; // about 1 km

test("the server gets the same place back, to about 10 m", () => {
  for (const n of nonces) for (const mask of geoMask("secret", n)) for (const x of places) {
    assert.ok(Math.abs(uncoord(mask, coord(mask, x)) - x) <= 0.00005 + 1e-9);
  }
  assert.equal(uncoord(1, coord(1, undefined)), undefined);
});

test("nobody can read the place from the code without the secret", () => {
  for (const n of nonces) for (const i of [0, 1]) for (const x of places) {
    const shown = coord(geoMask("secret", n)[i], x);
    assert.match(shown, /^[0-9a-z]{1,7}$/);
    assert.ok(!near(parseInt(shown, 36) / 1e4, x), "plain number in the code");
    assert.ok(!near(uncoord(geoMask("another secret", n)[i], shown), x), "opened with the wrong secret");
  }
});

test("the same place looks different in every code", () => {
  for (const n of nonces) assert.notEqual(...geoMask("secret", n)); // latitude and longitude each get their own number
  assert.equal(new Set(nonces.map((n) => coord(geoMask("secret", n)[0], 51.50073))).size, nonces.length);
});
