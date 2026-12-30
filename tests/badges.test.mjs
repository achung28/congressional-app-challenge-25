// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { badgesFor, inTopTenPercent, longestAfter } from "../src/lib/server/badges.ts";

test("the longest streak never goes down, also when a streak ends", () => {
  assert.equal(longestAfter(undefined, undefined, 1), 1);
  assert.equal(longestAfter(5, 5, 6), 6);
  assert.equal(longestAfter(undefined, 50, 1), 50); // from before this was stored
  assert.equal(longestAfter(80, 3, 1), 80);
  assert.equal(longestAfter("99", null, 2), 2);
});

test("the 10 and 100 day badges come on that day and stay", () => {
  assert.deepEqual(badgesFor(9, 9, [9]), { streak10: false, streak100: false, top10: false });
  assert.deepEqual(badgesFor(10, 0, []), { streak10: true, streak100: false, top10: false });
  assert.deepEqual(badgesFor(100, 1, [1]), { streak10: true, streak100: true, top10: false });
});

test("top 10% needs ten running streaks and a place at the top", () => {
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(inTopTenPercent(10, ten), true);
  assert.equal(inTopTenPercent(9, ten), false);
  assert.equal(inTopTenPercent(10, ten.slice(1)), false);
  assert.equal(inTopTenPercent(2, Array(10).fill(2)), false); // the first days
  assert.equal(inTopTenPercent(0, ten), false);
});
