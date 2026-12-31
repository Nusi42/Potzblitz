// The languages: every text the page shows is translated, with its values.
import assert from "node:assert/strict";
import { test } from "node:test";
import { textsIn, wordFaults } from "../kit/testing/words.ts";

test("every language has every text and no other", () => {
  assert.deepEqual(wordFaults(textsIn(["app", "engine", "kit/ui"]), "app/lang"), []);
});
