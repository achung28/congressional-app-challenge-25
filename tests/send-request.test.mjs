// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { runSendRequest, sendErrorText } from "../src/lib/send-request.ts";

const err = (code) => Object.assign(new Error(code), { code });

// A small stand-in for the database with the same rules: a record that exists can't be written over.
function store({ friend = false, mine = false, theirs = false, exists = true, offline = false } = {}) {
  const db = { mine, theirs };
  const write = (...keys) => async () => {
    if (offline) throw err("unavailable");
    if (!exists || keys.some((k) => db[k])) throw err("permission-denied");
    keys.forEach((k) => { db[k] = true; });
  };
  return {
    db,
    isFriend: async () => { if (offline) throw err("unavailable"); return friend; },
    isAsked: async () => db.mine,
    writeBoth: write("mine", "theirs"),
    writeMine: write("mine"),
    writeTheirs: write("theirs"),
  };
}

test("a new request reaches both lists", async () => {
  const s = store();
  assert.equal(await runSendRequest(s), "sent");
  assert.deepEqual(s.db, { mine: true, theirs: true });
});

test("asking again while the request waits says so", async () => {
  assert.equal(await runSendRequest(store({ mine: true, theirs: true })), "already-asked");
});

test("a request that reached only one list is completed", async () => {
  for (const half of [{ mine: true }, { theirs: true }]) {
    const s = store(half);
    assert.equal(await runSendRequest(s), "sent");
    assert.deepEqual(s.db, { mine: true, theirs: true });
  }
});

test("friends, unknown people and no connection", async () => {
  assert.equal(await runSendRequest(store({ friend: true })), "already-friends");
  const text = (o) => runSendRequest(store(o)).then(() => "", sendErrorText);
  assert.match(await text({ exists: false }), /doesn't match anyone/);
  assert.match(await text({ offline: true }), /Couldn't reach the server/);
});
