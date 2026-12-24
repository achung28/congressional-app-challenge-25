// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { isConnectionError, loadInGroups, refreshOn, withTimeout, writeErrorText } from "../src/lib/loading.ts";

const people = (ids) => ids.map((id) => ({ id, displayName: "Name " + id }));

test("asks for 101 names in groups of at most 100", async () => {
  const sizes = [];
  const ids = Array.from({ length: 101 }, (_, i) => "u" + i);
  const { found, failed } = await loadInGroups(ids, async (group) => { sizes.push(group.length); return people(group); });
  assert.deepEqual(sizes, [100, 1]);
  assert.equal(Object.keys(found).length, 101);
  assert.equal(failed, false);
});

test("one failed group keeps the other names", async (t) => {
  t.mock.method(console, "error", () => {});
  const { found, failed } = await loadInGroups(["a", "b", "c"], async (group) => {
    if (group.includes("a")) throw new Error("500");
    return people(group);
  }, 2);
  assert.deepEqual(Object.keys(found), ["c"]);
  assert.equal(failed, true);
});

test("gives up after the time limit, as a connection error", async () => {
  assert.equal(await withTimeout(Promise.resolve(1), 20), 1);
  const err = await withTimeout(new Promise(() => {}), 20).catch((e) => e);
  assert.equal(isConnectionError(err), true);
  assert.equal(isConnectionError(Object.assign(new Error("x"), { code: "permission-denied" })), false);
});

test("loads again on return (once a minute), when back online and on events, until stopped", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  let loads = 0;
  const stop = refreshOn(() => { loads++; }, ["friends-changed"]);
  const comeBack = () => document.dispatchEvent(new Event("visibilitychange"));
  comeBack();
  assert.equal(loads, 0, "just loaded");
  t.mock.timers.tick(60000);
  comeBack();
  comeBack();
  assert.equal(loads, 1);
  document.visibilityState = "hidden";
  t.mock.timers.tick(60000);
  comeBack();
  assert.equal(loads, 1, "leaving the app loads nothing");
  window.dispatchEvent(new Event("online"));
  t.mock.timers.tick(1000);
  assert.equal(loads, 2);
  window.dispatchEvent(new Event("friends-changed"));
  assert.equal(loads, 3);
  stop();
  window.dispatchEvent(new Event("friends-changed"));
  assert.equal(loads, 3);
});

test("a write that ran out of time is not called failed: it still runs later", async () => {
  const late = await withTimeout(new Promise(() => {}), 10).catch((e) => e);
  assert.match(writeErrorText(late, "Failed"), /when you're back online/);
  assert.equal(writeErrorText(Object.assign(new Error("x"), { code: "permission-denied" }), "Failed"), "Failed");
});
