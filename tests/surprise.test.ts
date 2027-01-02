// Designs by chance are as good as those of the catalogue.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { coloured } from "../app/wear.ts";
import { build } from "../engine/build.ts";
import { chance } from "../engine/chance.ts";
import { toDesign } from "../engine/design.ts";
import { surprise } from "../engine/surprise.ts";
import { freshKernel } from "../engine/testing.ts";

test("a hundred surprises are valid, closed, and none like another", async () => {
  const k = await freshKernel();
  let n = 0;
  const all = Array.from({ length: 100 }, () => surprise(() => chance(n++, 3, 5)));
  assert.equal(new Set(all.map((d) => JSON.stringify(d))).size, all.length);
  let steep = 0;
  for (const design of all) {
    assert.deepEqual(toDesign(design), design, "within the limits");
    const built = build(k, design, 5);
    assert.deepEqual(built.problems, []);
    if (built.steep > 0.12) steep++;
    for (const part of built.parts) {
      const solid = solidOf(k, part);
      assert.equal(solid.status(), "NoError", JSON.stringify(design));
      // Colours of their own leave the rest in pieces.
      if (!coloured(design))
        assert.equal(solid.decompose().length, 1, `in pieces: ${JSON.stringify(design)}`);
    }
  }
  assert.ok(steep < 10, `${steep} lean out far`);
});
