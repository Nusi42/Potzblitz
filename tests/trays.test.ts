import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { OUTLINES } from "../engine/catalogue.ts";
import { toDesign } from "../engine/design.ts";
import { cordsAt, cordsBelow } from "../engine/holes.ts";
import { fitted, freshKernel } from "../engine/testing.ts";
import { spots } from "../engine/trays.ts";

const usual = { outline: OUTLINES.tub, height: 110, diameter: 120 };

test("pots that join are watered alike or each in its own way", async () => {
  for (const [own, others, names] of [
    [{ water: "saucer", aroundWater: "same" }, 2, ["pot", "saucer", "side"]],
    [{ water: "wrap", aroundWater: "same", trayHigh: 0.3 }, 1, ["pot", "saucer", "side"]],
    [{ water: "none", aroundWater: "saucer" }, 5, ["pot", "saucer", "side"]],
    [{ water: "saucer", aroundWater: "none" }, 4, ["pot", "saucer", "side"]],
    // Here shrinking the shape of the foot leaves a rest outside of it.
    [
      { water: "none", aroundWater: "saucer", outline: OUTLINES.bowl, diameter: 130, height: 90 },
      3,
      ["pot", "saucer", "side"],
    ],
    [
      { water: "none", aroundWater: "cord" },
      2,
      ["dipstick", "float", "insert", "pot", "side", "stand"],
    ],
    [
      { water: "tray", aroundWater: "saucer", outline: OUTLINES.tulip },
      8,
      ["pot", "saucer", "side", "tray"],
    ],
  ] as const) {
    const k = await freshKernel();
    const what = JSON.stringify(own);
    const d = toDesign({ ...usual, ...own, around: others, aroundWide: 0.7 });
    const { parts, problems, water } = build(k, d, 3);
    assert.deepEqual(problems, [], what);
    assert.deepEqual([...new Set(parts.map((p) => p.name))].sort(), [...names], what);
    assert.equal(water > 0, d.water === "tray" || d.aroundWater === "cord", what);
    const placed = parts.map((p) => ({ name: p.name, solid: solidOf(k, fitted(p)) }));
    for (const [i, a] of placed.entries()) {
      assert.equal(a.solid.decompose().length, 1, `${what}: ${a.name} is in pieces`);
      for (const b of placed.slice(i + 1))
        assert.ok(a.solid.intersect(b.solid).volume() < 0.5, `${what}: ${a.name} and ${b.name}`);
    }
    // The one in the middle comes out upwards, with its tray or without.
    const [middle, ...rest] = placed.filter((p) => p.name !== "saucer" || d.aroundWater !== "none");
    if (!middle || d.water === "tray") continue;
    for (const up of [3, 15, 60])
      for (const o of rest.filter((p) => p.name === "side"))
        assert.ok(middle.solid.translate([0, 0, up]).intersect(o.solid).volume() < 0.5, what);
  }
});

test("water gets out of a pot on a tray, beside what it stands on", async () => {
  const k = await freshKernel();
  const d = toDesign({ ...usual, water: "saucer", around: 2, aroundWater: "same" });
  const { parts } = build(k, d, 3);
  const all = parts.map((p) => ({ name: p.name, solid: solidOf(k, fitted(p)) }));
  const trays = all.filter((p) => p.name === "saucer").map((p) => p.solid);
  for (const pot of all.filter((p) => p.name !== "saucer")) {
    const low = pot.solid.boundingBox().min[2];
    const floor = pot.solid.slice(low + 0.2);
    // What is missing within its outline, of the size of a hole of 6 mm.
    const drains = floor
      .hull()
      .subtract(floor)
      .decompose()
      .filter((c) => c.area() > 20 && c.area() < 40);
    assert.ok(drains.length >= 3, pot.name);
    for (const tray of trays) {
      const under = tray.slice(low - 0.2);
      for (const c of drains) assert.ok(c.intersect(under).area() < 0.1, pot.name);
    }
  }
});

test("a crescent has its first place inside of it", async () => {
  const k = await freshKernel();
  const crescent = k.CrossSection.circle(50, 64).subtract(
    k.CrossSection.circle(45, 64).translate([0, 20]),
  );
  for (const [x, y] of spots(crescent, 3, 5, 10))
    assert.ok(crescent.intersect(k.CrossSection.circle(1, 12).translate([x, y])).area() > 3);
});

test("a hanging pot has as many holes as wanted, and is thicker around them", async () => {
  const k = await freshKernel();
  for (const hangCount of [3, 4, 5]) {
    const d = toDesign({ ...usual, use: "hang", hangCount, hangHole: 8, hangBelow: 20 });
    const [weak, strong] = [false, true].map((hangStrong) => build(k, { ...d, hangStrong }, 3));
    const pot = weak?.parts[0];
    if (!pot || !strong || !weak) return assert.fail();
    assert.equal(solidOf(k, pot).genus(), hangCount);
    assert.ok((strong.strain ?? 9) < (weak.strain ?? 0), "it carries more");
    assert.equal(cordsAt(d).length, hangCount);
  }
  // One with a hidden tray is made in another way, and has them, too.
  const hidden = toDesign({ ...usual, use: "hang", water: "tray" });
  const [thin, thick] = [false, true].map((hangStrong) => {
    const part = build(k, { ...hidden, hangStrong }, 3).parts[0];
    return part ? solidOf(k, part) : assert.fail();
  });
  assert.ok((thick?.volume() ?? 0) > (thin?.volume() ?? 0) + 300);
  assert.equal(thick?.genus(), thin?.genus());
  // Never so close to the rim that the hole would tear out.
  assert.equal(cordsBelow({ hangCount: 3, hangHole: 12, hangBelow: 6, height: 100 }), 10);
});

test("what drips from a pot on the wall or on cords is caught by a saucer that hangs, too", async () => {
  const k = await freshKernel();
  for (const water of ["saucer", "wrap"] as const)
    for (const use of ["wall", "hang"] as const) {
      const d = toDesign({ ...usual, use, water });
      const { parts, problems } = build(k, d, 3);
      assert.deepEqual(problems, []);
      const [pot, saucer] = ["pot", "saucer"].map((n) => {
        const part = parts.find((p) => p.name === n);
        return part ? solidOf(k, fitted(part)) : assert.fail(n);
      });
      if (!pot || !saucer) return assert.fail();
      assert.ok(pot.intersect(saucer).volume() < 0.5, `${use}, ${water}`);
      assert.equal(saucer.genus(), use === "wall" ? 1 : 3, `${use}, ${water}`);
      // On the wall both are flat behind, the saucer against it.
      if (use === "wall") {
        const [front, back] = [pot.boundingBox().max[1], saucer.boundingBox().max[1]];
        assert.ok(back > front && back - front < 4);
        assert.ok(saucer.boundingBox().max[2] > pot.boundingBox().max[2] - 6);
      }
    }
});
