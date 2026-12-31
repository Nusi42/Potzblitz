// What the page says when something does not fit.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

test("every reason of the engine that leaves something out says what, and what helps", () => {
  const names = readFileSync("app/names.ts", "utf8");
  const without = [
    // One mark that has nothing to show, a setting that is blocked, and no catalogue.
    ...["There is nothing to print in this picture or text.", "The wall is too thin for grooves."],
    "no designs",
  ];
  for (const file of readdirSync("engine").filter((f) => f.endsWith(".ts") && f !== "testing.ts"))
    for (const [, why = ""] of readFileSync(`engine/${file}`, "utf8").matchAll(
      /new Error\(\s*"([^"]+)"/g,
    ))
      if (!without.includes(why)) assert.ok(names.includes(`"${why}": [`), `${file}: ${why}`);
});
