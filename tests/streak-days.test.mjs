// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { dayBeforeRemoval, hoursToNextUtcDay, nextStreak, pairDayPath, streakEnd } from "../src/lib/server/dates.ts";

// Plays a list of [UTC time, time zone] scans the way /api/meetups does and returns the streak after each one.
function play(scans, before = {}) {
  let { streak, lastDay, lastMs } = before;
  return scans.map(([time, tz]) => {
    const now = Date.parse(time);
    const next = nextStreak({ streak, lastDay, lastMs }, now, tz);
    if (next.change === "up" || next.change === "restart") streak = next.streak;
    ({ lastDay } = next);
    lastMs = now;
    return next.streak;
  });
}

test("changing the phone's time zone every hour gives one more day at most", () => {
  const cities = ["America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Pacific/Auckland", "Pacific/Fiji", "Pacific/Guadalcanal", "Australia/Brisbane", "Asia/Seoul", "Asia/Kuala_Lumpur"];
  const scans = [["2027-01-01T06:55Z", "Asia/Seoul"], ...cities.map((tz, i) => [`2027-01-01T${String(8 + i).padStart(2, "0")}:02Z`, tz])];
  assert.equal(play(scans).at(-1), 2);
});

test("flying west or east keeps the streak", () => {
  assert.deepEqual(play([["2026-12-31T10:00Z", "Asia/Seoul"], ["2027-01-01T10:00Z", "Asia/Seoul"], ["2027-01-02T20:00Z", "America/Los_Angeles"]]), [1, 2, 3]);
  // 1 January 20:00 in Los Angeles is 2 January in Seoul; they land and meet on the 3rd.
  assert.deepEqual(play([["2027-01-01T04:00Z", "America/Los_Angeles"], ["2027-01-02T04:00Z", "America/Los_Angeles"], ["2027-01-03T03:00Z", "Asia/Seoul"]]), [1, 2, 3]);
});

test("a day begins at midnight, not after a number of hours", () => {
  assert.deepEqual(play([["2027-01-01T14:50Z", "Asia/Seoul"], ["2027-01-01T15:10Z", "Asia/Seoul"]]), [1, 2]);
  assert.deepEqual(play([["2027-01-01T01:00Z", "Asia/Seoul"], ["2027-01-01T14:59Z", "Asia/Seoul"]]), [1, 1]);
});

test("two phones in neighbouring time zones still count every day", () => {
  const scans = ["01", "02", "03"].flatMap((d) => [[`2027-01-${d}T23:10Z`, "Europe/London"], [`2027-01-${d}T23:15Z`, "Europe/Paris"]]);
  assert.equal(play(scans).at(-1), 3);
});

test("a deleted meetup doesn't make the same day count again", () => {
  // The newest meetup left is yesterday's, but the connection remembers today.
  const now = Date.parse("2027-01-02T05:00Z");
  assert.equal(nextStreak({ streak: 2, lastDay: "2027-01-02", lastMs: now - 86400000 }, now, "UTC").change, "same");
  assert.equal(nextStreak({ streak: 2, lastDay: "2027-01-02" }, now, "UTC").change, "same");
});

test("a missed day starts again at 1 and names the old streak, only above 1", () => {
  const now = Date.parse("2027-01-10T05:00Z"), lastMs = Date.parse("2027-01-08T05:00Z");
  assert.deepEqual(nextStreak({ streak: 7, lastDay: "2027-01-08", lastMs }, now, "UTC"), { change: "restart", streak: 1, lastDay: "2027-01-10", endedStreak: 7 });
  assert.equal(nextStreak({ streak: 1, lastDay: "2027-01-08", lastMs }, now, "UTC").endedStreak, undefined);
});

test("connections from before lastDay was saved go on as before", () => {
  const now = Date.parse("2027-01-10T05:00Z");
  assert.deepEqual(nextStreak({ streak: 4, lastMs: Date.parse("2027-01-09T05:00Z") }, now, "UTC"), { change: "up", streak: 5, lastDay: "2027-01-10" });
  assert.deepEqual(nextStreak({ streak: 4, lastMs: now - 3600000 }, now, "UTC"), { change: "same", streak: 4, lastDay: "2027-01-10" });
  assert.equal(nextStreak({ lastMs: Date.parse("2027-01-09T05:00Z") }, now, "UTC").streak, 2);
  assert.equal(nextStreak({}, now, "UTC").change, "first");
});

test("the streak runs out when the next day is over where they are now", () => {
  const LA = "America/Los_Angeles";
  // Counted on 1 January in Seoul. The same date in Los Angeles counts nothing, but they have all of 2 January there.
  assert.equal(streakEnd("2027-01-01", Date.parse("2027-01-01T01:00Z"), "Asia/Seoul"), Date.parse("2027-01-02T15:00Z"));
  assert.equal(streakEnd("2027-01-01", Date.parse("2027-01-02T02:00Z"), LA), Date.parse("2027-01-03T08:00Z"));
  // Counted on the 2nd in Seoul, still the 1st in Los Angeles: the 3rd there goes on with the streak.
  assert.equal(streakEnd("2027-01-02", Date.parse("2027-01-02T02:00Z"), LA), Date.parse("2027-01-04T08:00Z"));
});

test("the wait after a daily limit is given in hours", () => {
  assert.equal(hoursToNextUtcDay(Date.parse("2026-12-31T23:30Z")), 1);
  assert.equal(hoursToNextUtcDay(Date.parse("2027-01-01T00:00Z")), 24);
  assert.equal(hoursToNextUtcDay(Date.parse("2027-01-01T14:20Z")), 10);
});

test("a day that counted before two friends removed each other doesn't count again", () => {
  const now = Date.parse("2027-01-10T05:00:00Z");
  assert.equal(dayBeforeRemoval("2027-01-10", now, "UTC"), "2027-01-10");
  assert.equal(dayBeforeRemoval("2027-01-11", now, "UTC"), "2027-01-11"); // counted further east
  assert.equal(dayBeforeRemoval("2027-01-09", now, "UTC"), undefined); // over: the new friendship starts from zero
  assert.equal(dayBeforeRemoval(undefined, now, "UTC"), undefined);
  assert.equal(pairDayPath("b", "a"), pairDayPath("a", "b"));
  // Friends again one time zone further west, with a scan before and after midnight there.
  const scans = [["2027-01-10T05:59:00Z", "America/Chicago"], ["2027-01-10T06:01:00Z", "America/Chicago"]];
  assert.deepEqual(play(scans), [1, 2]);
  assert.deepEqual(play(scans, { lastDay: dayBeforeRemoval("2027-01-10", Date.parse(scans[0][0]), "America/Chicago") }), [1, 1]);
});
