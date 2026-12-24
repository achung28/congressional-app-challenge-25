// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { cleanDisplayName } from "../src/lib/utils.ts";
import { handleKey, nameProblem } from "../src/lib/server/names.ts";

const key = (name) => handleKey(cleanDisplayName(name));
const problem = (name) => nameProblem(cleanDisplayName(name));

test("names that look the same are the same name", () => {
  for (const same of ["ana lee", "Ana  Lee", " Ana Lee\n", "Ana Lee\u200b", "\u202eAna Lee", "A\u00adna Lee", "\uff21na Lee", "Ana\u00a0Lee", "Ana Lee\u3164", "Ana Lee\ufe0f", "Ana Lee\u200d"]) {
    assert.equal(key(same), key("Ana Lee"), JSON.stringify(same));
  }
  assert.equal(key("Jose\u200b\u0301"), key("Jos\u00e9"));
  assert.equal(key("Ana \u2764\ufe0f"), key("Ana \u2764"));
});

test("refuses names with nothing to see and look-alike letters", () => {
  for (const bad of ["", "\u200b\u200b", "\u3164", "\u2800", "...", "- -", "__x__", "\u0410na Lee", "An\u03b1 Lee"]) assert.notEqual(problem(bad), "", JSON.stringify(bad));
  for (const good of ["Ana Lee", "\ubbfc\uc900 Kim", "\u0410\u043d\u044f", "Jos\u00e9", "7", "\u{1F31F}", "\u{1F1F0}\u{1F1F7}", "O'Neil-Smith"]) assert.equal(problem(good), "", good);
});

test("keeps emoji whole and stays within 30", () => {
  const family = "\u{1F468}\u200d\u{1F469}\u200d\u{1F467}", astronaut = "\u{1F469}\u{1F3FD}\u200d\u{1F680}", redHair = "\u{1F468}\u200d\u{1F9B0}";
  for (const e of [family, astronaut, redHair, "\u2764\ufe0f\u200d\u{1F525}"]) assert.equal(cleanDisplayName(e), e);
  assert.equal(cleanDisplayName("a".repeat(29) + "\u{1F600}"), "a".repeat(29));
  assert.equal(cleanDisplayName("a".repeat(28) + family), "a".repeat(28));
  assert.equal(cleanDisplayName("a".repeat(40)).length, 30);
  for (const x of ["ok\ud83d", family.repeat(30), "\ufdfa".repeat(9)]) {
    const once = cleanDisplayName(x);
    assert.ok(once.length <= 30 && encodeURIComponent(once));
    assert.equal(cleanDisplayName(once), once);
  }
});
