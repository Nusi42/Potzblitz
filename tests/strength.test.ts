// What a pot carries: the numbers go the right way, and stay on the careful side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { OUTLINES } from "../engine/catalogue.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { carries, legStrain, MATERIAL } from "../engine/strength.ts";
import { MATERIAL_NAMES } from "../kit/print/estimate.ts";
import { freshKernel } from "../engine/testing.ts";

const k = await freshKernel();
const usual = { outline: OUTLINES.tub, height: 110, diameter: 120 };
const strainOf = (own: Partial<Design>) => build(k, toDesign({ ...usual, ...own }), 2).strain;
const needed = (own: Partial<Design>) => strainOf(own) ?? assert.fail(JSON.stringify(own));

test("only what does not stand by itself has a limit", () => {
  assert.equal(strainOf({}), undefined);
  assert.equal(strainOf({ use: "hang", solid: true }), undefined);
  for (const own of [{ use: "hang" }, { use: "wall" }, { legs: "straight" }] as const)
    assert.ok(needed(own) > 0);
});

test("a cord's hole has the stress that is worked out by hand", () => {
  // Half of 1 kg at 30° is 5.66 N. Beside the hole 3 × 5.66 / (10 × 1.915), and from the
  // side 5.66 × 2 / 2 / (23 × 0.667).
  assert.ok(Math.abs(needed({ use: "hang", texture: "none" }) - 1.256) < 0.03);
});

test("a thicker wall carries more, a thinner bar and a longer leg less", () => {
  for (const use of ["hang", "wall"] as const)
    assert.ok(needed({ use, wall: 4 }) < needed({ use, wall: 2 }), use);
  const slots = { use: "hang", open: "slots", openCount: 30 } as const;
  assert.ok(needed({ ...slots, bar: 1 }) >= needed({ use: "hang" }));
  const leg = (legs: Design["legs"], legHeight: number) => legStrain({ legs, legHeight });
  assert.ok(leg("splayed", 100) > leg("splayed", 50));
  assert.ok(leg("splayed", 80) > leg("straight", 80));
});

test("a wall hook has the same wall around it as the pot", () => {
  // The slot below the screw is no thin wall: with it taken for one there were 6.
  assert.ok(needed({ use: "wall", texture: "none" }) < 4);
});

test("a load is safe, unsure or may break it, and never more than 20 kg are safe", () => {
  const zone = (holds: number) => carries(1.25, "petg", { holds, pot: 100 }).zone;
  assert.deepEqual([500, 2000, 6000].map(zone), ["safe", "unsure", "breaks"]);
  for (const material of MATERIAL_NAMES) {
    const { safe, breaks } = carries(1, material, { holds: 1000, pot: 0 });
    // Far below what the data sheet would say.
    assert.ok(safe <= MATERIAL[material].layers / 12 && breaks <= MATERIAL[material].layers / 4);
    assert.equal(carries(1e-6, material, { holds: 1, pot: 0 }).safe, 20);
  }
});
