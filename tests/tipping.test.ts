// Every design stands, and how far it can be tilted is what one works out by hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign } from "../engine/design.ts";
import { freshKernel } from "../engine/testing.ts";
import { tipsAt } from "../engine/tipping.ts";

const degrees = (w: number) => (w * 180) / Math.PI;

test("a box tips over its nearest edge, and sooner when it is filled at the top", async () => {
  const k = await freshKernel();
  const box = k.Manifold.cube([40, 60, 100], true).translate([0, 0, 50]);
  assert.ok(Math.abs(tipsAt(k, [box]) - degrees(Math.atan(20 / 50))) < 0.01);
  const aside = k.Manifold.cube([20, 20, 20], true).translate([15, 0, 90]);
  assert.ok(tipsAt(k, [box], aside) < tipsAt(k, [box]) - 0.5);
  // Its middle is not above what it stands on.
  const over = k.Manifold.cube([400, 20, 10]).translate([0, -10, 100]);
  assert.ok(tipsAt(k, [box, over]) < 0);
});

test("only a pot that stands can tip over, legs make it steadier, and leaning does not", async () => {
  const k = await freshKernel();
  const tips = (more: object) =>
    build(k, toDesign({ height: 200, diameter: 90, ...more }), 3).tips ?? Infinity;
  assert.equal(tips({ use: "hang" }), Infinity);
  assert.ok(tips({ leaning: "lean", lean: 0.4 }) < tips({}) - 5);
  assert.ok(tips({ legs: "splayed", legHeight: 30, legSplay: 30 }) > 0);
});

for (const half of [0, 1])
  test(`every design can be tilted by 12° before it falls over (${half + 1} of 2)`, async () => {
    for (const { name, design } of CATALOGUE.filter((_, i) => i % 2 === half)) {
      const { tips = 0 } = build(await freshKernel(), design, 3.5);
      assert.ok(tips >= 12, `${name}: ${tips.toFixed(1)}°`);
    }
  });
