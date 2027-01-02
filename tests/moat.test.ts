// Openings that narrow, the skin behind them, and the cup that is one piece with its pot.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign } from "../engine/design.ts";
import { HOOK } from "../engine/holes.ts";
import { moatHigh } from "../engine/moat.ts";
import { freshKernel } from "../engine/testing.ts";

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
    assert.ok(water > 10, `${water} ml`);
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

/** At which heights below its rim a cup is open to the outside. */
function leaks({ pot }: Made, low: number, rim: number): number[] {
  const { min, max } = pot.boundingBox();
  const out: number[] = [];
  for (let z = low; z < rim; z += 0.5) {
    const all = k.CrossSection.square([max[0] - min[0] + 20, max[1] - min[1] + 20])
      .translate([min[0] - 10, min[1] - 10])
      .subtract(pot.slice(z));
    const [around] = all.decompose().sort((a, b) => b.bounds().max[0] - a.bounds().max[0]);
    // What is around the pot is nowhere within it.
    if (around && around.intersect(k.CrossSection.circle(20)).area() > 0.1) out.push(z);
  }
  return out;
}

test("a cup holds water up to its rim, also on the wall and with anything cut in behind", () => {
  const moat = CATALOGUE.find((c) => c.name === "Moat Point")?.design;
  const wide = { use: "wall", water: "moat", moatHigh: 0.4, wall: 3 };
  const text = { what: "WWW", look: "engraved", around: 180, up: 0.2, depth: 2 };
  for (const more of [
    { ...moat },
    { ...moat, use: "wall" },
    { ...wide, bands: 3, bandsUp: 0.2 },
    { ...wide, text },
    { water: "moat", section: "star" },
  ]) {
    const d = toDesign({ height: 100, diameter: 100, ...more });
    const found = made(more);
    assert.deepEqual(leaks(found, d.floor + 0.3, moatHigh(d) - 0.2), [], JSON.stringify(more));
  }
});

test("a cup and its pot share a floor without slits, and the cup is deeper than a thick one", () => {
  for (const more of [{}, { section: "star" }, { use: "wall" }]) {
    const { pot } = made({ water: "moat", ...more });
    assert.equal(pot.slice(1).numContour(), 1, JSON.stringify(more));
  }
  const low = { water: "moat", floor: 10, moatHigh: 0.08 };
  const { pot } = made({ ...straight, ...low });
  assert.equal(moatHigh(toDesign({ height: 100, ...low })), 20);
  assert.ok(pot.slice(19).decompose().length > 1);
});

test("cells get narrower towards their own middle", () => {
  const d = toDesign({ ...open, open: "cells", height: 100, diameter: 100 });
  const at = (narrow: number, r: number, thick: number) => {
    const { pot } = made({ ...d, openNarrow: narrow });
    const ring = k.Manifold.cylinder(98, r + thick, r + thick, 360)
      .subtract(k.Manifold.cylinder(98, r - thick, r - thick, 360))
      .translate([0, 0, 1]);
    return ring.subtract(pot);
  };
  // What is left of each at the soil lies within what it is outside.
  const inside = at(0.9, 50 - d.wall + 0.2, 0.05);
  const to = (50 - d.wall + 0.2) / 49.7;
  const beyond = inside.subtract(at(0, 49.7, 0.15).scale([to, to, 1]));
  assert.ok(inside.volume() > 1);
  assert.ok(beyond.volume() < 0.02 * inside.volume(), `${beyond.volume()} of ${inside.volume()}`);
});

test("a skin that closes nothing yet is told", () => {
  assert.equal(made({ ...open, openSkin: 0.05 }).skinless, true);
  assert.equal(made({ ...open, openSkin: 0.5 }).skinless, false);
});

test("the cup's wall is as thick as the pot's, also on a triangle", () => {
  for (const wall of [2, 4])
    for (const more of [{}, { section: "polygon", sides: 3 }, { section: "polygon", sides: 6 }]) {
      const { pot } = made({ water: "moat", moatHigh: 0.3, wall, ...more });
      // At the back, where a triangle has a side.
      const ring = pot.slice(15);
      const { max } = ring.bounds();
      const line = k.CrossSection.square([0.2, 40]).translate([5, max[1] - 40]);
      const all = ring.intersect(line).decompose();
      const [outside] = all.map((one) => one.bounds()).sort((a, b) => b.max[1] - a.max[1]);
      assert.ok(outside);
      const thick = outside.max[1] - outside.min[1];
      const what = `${thick} for ${wall}, ${JSON.stringify(more)}`;
      assert.ok(thick > 0.85 * wall && thick < 1.5 * wall, what);
    }
});

test("on the wall the cup ends below the hole for the screw, or there is none", () => {
  const filled = (height: number, moatHigh: number, more = {}) => {
    const { pot, problems } = made({ use: "wall", water: "moat", height, moatHigh, ...more });
    const back = pot.boundingBox().max[1];
    const head = k.Manifold.cylinder(1, HOOK.head - 0.2, HOOK.head - 0.2, 32)
      .rotate([-90, 0, 0])
      .translate([0, back - 1.2, height - HOOK.below]);
    return { filled: pot.intersect(head).volume() / head.volume(), problems };
  };
  assert.deepEqual(filled(45, 0.5), { filled: 0, problems: [] });
  const waves = { rim: "waves", rimCount: 40, rimHeight: 10 };
  assert.deepEqual(filled(50, 0.5, waves), { filled: 0, problems: [] });
  assert.deepEqual(filled(35, 0.2), {
    filled: 0,
    problems: ["The pot is too low for this much water."],
  });
});

test("a text in its own filament and the cup are never in the same place", () => {
  for (const use of ["wall", "stand"])
    for (const look of ["inlay", "raisedPart"]) {
      const around = use === "wall" ? 180 : 0;
      const text = { what: "Abc", size: 12, look, up: 0.1, around };
      const { parts, pot } = made({ water: "moat", use, text, moatHigh: 0.3 });
      const own = parts.find((p) => p.name === "text");
      assert.ok(own);
      assert.ok(pot.intersect(solidOf(k, own)).volume() < 0.5, `${use}, ${look}`);
      assert.ok(solidOf(k, own).volume() > 20, `${use}, ${look}`);
    }
});
