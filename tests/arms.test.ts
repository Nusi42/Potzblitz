// Pots with more than two arms, which reach into each other in the middle.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { SECTIONS, toDesign } from "../engine/design.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

for (const armCount of [3, 4, 5, 6])
  test(`${armCount} arms of any section have no hole but their ends`, async () => {
    for (const section of SECTIONS) {
      const d = { form: "arms", armCount, diameter: 50, height: 120, section, sides: 5, twist: 40 };
      // Its memory is only given back with all of it.
      const k = await freshKernel();
      const { parts } = build(k, toDesign(d), 3.5);
      const pot = solidOf(k, fitted(parts[0] ?? assert.fail()));
      assert.equal(pot.genus(), armCount - 1, section);
      assert.equal(pot.decompose().length, 1, section);
    }
  });
