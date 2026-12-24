// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { anyPanelOpen, closePanels, openPanel } from "../src/lib/panels.ts";

// A small stand-in for the browser history: go() sends popstate a moment later, as browsers do.
const entries = [{ page: "before" }, { page: "home" }];
let at = 1;
globalThis.window = Object.assign(new EventTarget(), {
  history: {
    get state() { return entries[at]; },
    pushState(state) { entries.splice(++at, Infinity, state); },
    go(n) {
      setTimeout(() => { at += n; window.dispatchEvent(Object.assign(new Event("popstate"), { state: entries[at] })); }, 5);
    },
  },
});
const back = () => window.history.go(-1);
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const closed = [];
const panel = (name) => openPanel(() => closed.push(name));
test.beforeEach(() => { closed.length = 0; entries.length = 2; at = 1; });

test("Back closes only the top panel, then the next one", async () => {
  panel("friend");
  panel("photo");
  back();
  await wait();
  assert.deepEqual(closed, ["photo"]);
  back();
  await wait();
  assert.deepEqual(closed, ["photo", "friend"]);
  assert.equal(at, 1, "still on Home");
});

test("X takes the history entry away, and a double tap doesn't leave the page", async () => {
  panel("settings");
  closePanels();
  closePanels();
  await wait();
  assert.deepEqual(closed, ["settings"]);
  assert.equal(at, 1);
  closePanels();
  await wait();
  assert.equal(at, 1);
});

test("the bottom bar closes all panels", async () => {
  panel("friend");
  panel("photo");
  closePanels(Infinity);
  await wait();
  assert.deepEqual(closed, ["photo", "friend"]);
  assert.equal(at, 1);
});

test("Escape closes the top panel", async () => {
  panel("settings");
  window.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
  await wait();
  assert.deepEqual(closed, ["settings"]);
});

test("a panel opened after a reload on an old panel entry still closes with Back", async () => {
  entries.push({ unreelPanel: "from-before-the-reload" });
  at = 2;
  panel("friend");
  back();
  await wait();
  assert.deepEqual(closed, ["friend"]);
});

test("leaving the page with a panel open forgets the panel", () => {
  const forget = panel("settings");
  forget();
  assert.equal(anyPanelOpen(), false);
});

test("closes without the history when another page entry is on top", () => {
  panel("settings");
  entries[at] = { page: "other" };
  closePanels();
  assert.deepEqual(closed, ["settings"]);
});
