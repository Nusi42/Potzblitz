// Openings that narrow, the skin behind them, and the cup that is one piece with its pot.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { freshKernel, solidOf } from "../engine/testing.ts";

const k = await freshKernel();
const made = (more: object) => {
  const built = build(k, toDesign({ height: 100, diameter: 100, ...more }), 2);
  const [first] = built.parts;
  assert.ok(first);
  return { ...built, pot: solidOf(k, first), names: built.parts.map((p) => p.name) };
};
type Made = ReturnType<typeof made>;
/** How much of a ring of the wall is there, seen from above: `r` is its middle, a cylinder's wall. */
const wall = ({ pot }: Made, r: number, low: number, high: number) => {
  const ring = k.Manifold.cylinder(high - low, r + 0.05, r + 0.05, 128)
    .subtract(k.Manifold.cylinder(high - low, r - 0.05, r - 0.05, 128))
    .translate([0, 0, low]);
  return pot.intersect(ring).volume() / ring.volume();
};
const straight = { outline: Array.from({ length: 9 }, () => 1) };
const open = { ...straight, open: "rounds", openCount: 12, openRows: 5, wall: 4 };

test("openings get narrower towards the soil and stay as wide outside", () => {
  const [even, funnel] = [made(open), made({ ...open, openNarrow: 0.6 })];
  const [out, inside] = [49.8, 46.2];
  assert.ok(Math.abs(wall(even, out, 20, 80) - wall(funnel, out, 20, 80)) < 0.05);
  const gone = (m: Made) => 1 - wall(m, inside, 20, 80);
  // 0.4 as wide and as high.
  assert.ok(Math.abs(gone(funnel) / gone(even) - 0.16) < 0.04, String(gone(funnel) / gone(even)));
});

test("a skin closes them from the top down, and below they go through", () => {
  const d = made({ ...open, openSkin: 0.5 });
  assert.ok(wall(d, 46.8, 55, 90) > 0.999);
  assert.ok(wall(d, 46.8, 10, 45) < 0.9);
  assert.ok(wall(d, 48, 55, 90) < 0.9);
});

test("an open pot needs no inner one where the skin closes every opening", () => {
  assert.deepEqual(made({ ...open, openSkin: 0.5 }).names, ["pot", "inner"]);
  assert.deepEqual(made({ ...open, openSkin: 1 }).names, ["pot"]);
  const thin = made({ ...open, wall: 1.2, openSkin: 1 });
  assert.deepEqual(thin.problems, ["The wall is too thin for a skin behind the openings."]);
  assert.deepEqual(thin.names, ["pot", "inner"]);
});

test("a cup at the foot is one piece with the pot, which drains into it", () => {
  const d = { ...open, water: "moat", moatHigh: 0.25, openSkin: 0.6 };
  for (const more of [{}, { legs: "straight" }, { use: "wall" }, { section: "star", twist: 40 }]) {
    const { pot, names, problems, water } = made({ ...d, ...more });
    assert.deepEqual(problems, []);
    assert.deepEqual(names, "legs" in more ? ["pot", "legs"] : ["pot"]);
    assert.equal(pot.decompose().length, 1);
    assert.ok(water > 15, `${water} ml`);
  }
  const { pot } = made(d);
  const { min, max } = pot.boundingBox();
  // It is around the pot, so what drips falls into it, and is no higher than it says.
  assert.ok(max[0] - min[0] > 110);
  assert.ok(pot.slice(26).area() < pot.slice(24).area() - 500);
  // At its floor there is a way out of the pot.
  const plain = made({ water: "moat", ...straight });
  assert.ok(wall(plain, 49, 3, 5) < 0.9);
  assert.ok(wall(plain, 49, 40, 60) > 0.999);
});
