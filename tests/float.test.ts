// The float in the reservoir: it swims, moves freely, and its stem shows how much water is left.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

const PETG = 0.00127;
const made = async (more: object) => {
  const k = await freshKernel();
  const d = toDesign({ diameter: 140, height: 130, reservoir: 30, water: "cup", ...more });
  const { parts, problems, cork } = build(k, d, 2.5);
  const all = (name: string) =>
    parts.filter((p) => p.name === name).map((p) => solidOf(k, fitted(p)));
  return { k, d, all, problems, cork };
};

const NARROW = { diameter: 150, height: 100, outline: [0.45, 0.6, 0.7, 0.8, 0.9, 1, 1, 1, 1] };
for (const [name, more] of [
  ["with soil", {}],
  ["with cords", { water: "cord" }],
  ["above a narrow foot", NARROW],
] as const)
  test(`it swims in the reservoir and stays clear of all others: ${name}`, async () => {
    const { k, d, all, problems } = await made(more);
    assert.deepEqual(problems, []);
    const [float, stem] = [all("float")[0] ?? assert.fail(), all("dipstick")[0] ?? assert.fail()];
    const both = (float.volume() + stem.volume()) * PETG;
    // All that is below the water while it is full, 2.5 mm below the top of the box.
    const { min, max } = float.boundingBox();
    const full = k.Manifold.extrude(float.project(), max[2] - min[2] - 2.5);
    assert.ok(full.volume() / 1000 > both, `${both} g in ${full.volume() / 1000} ml`);
    // The hollow is closed: water gets in nowhere.
    assert.ok(float.volume() < 0.6 * float.project().area() * (max[2] - min[2]));
    assert.equal(k.Manifold.extrude(float.project(), 1).genus(), 0);
    const others = ["pot", "insert", "stand", "cup"].flatMap(all);
    assert.ok(Math.abs(min[2] - d.floor) < 0.01, "on the floor when it is empty");
    for (const up of [0, 5, 10, d.reservoir - (max[2] - min[2]) - 0.5])
      for (const other of others)
        for (const part of [float, stem])
          assert.ok(
            part
              .translate([0, 0, up + 0.01])
              .intersect(other)
              .volume() < 0.01,
            `${up} mm`,
          );
    // The plates for empty and full begin level with the tube, when it is empty and when it is full.
    const tube = (all("insert")[0] ?? assert.fail()).boundingBox().max[2];
    const travel = d.reservoir - (max[2] - min[2]) - 0.5;
    const wideAt = (z: number) => {
      const { min, max } = stem.slice(z).bounds();
      return max[0] - min[0];
    };
    for (const z of [tube, tube - travel])
      assert.ok(wideAt(z - 0.3) < 3.2 && wideAt(z + 0.3) > 5.5, `a mark at ${z}`);
    // The stem comes out above the rim even when it is empty.
    assert.ok(stem.boundingBox().max[2] > d.height + 5);
  });

test("the insert still stands on one ring, and every pot around another has a float of its own", async () => {
  const { all, problems } = await made({ around: 3, aroundWater: "cord", water: "cup" });
  assert.deepEqual(problems, []);
  for (const ring of all("stand")) assert.equal(ring.decompose().length, 1);
  assert.deepEqual([all("float").length, all("dipstick").length, all("stand").length], [4, 4, 4]);
});

test("a box to fill swims with what is in it, even full of water, and its lid goes in", async () => {
  for (const more of [{}, { water: "cord" }, NARROW]) {
    const { d, all, cork, problems } = await made({ ...more, floatOf: "box" });
    assert.deepEqual(problems, []);
    const [box, lid] = [all("float")[0] ?? assert.fail(), all("float")[1] ?? assert.fail()];
    const stem = all("dipstick")[0] ?? assert.fail();
    assert.ok(cork);
    assert.ok(box.intersect(lid).volume() < 0.01);
    assert.ok(Math.abs(lid.boundingBox().min[2] - d.floor) < 0.01);
    // Foam of 50 kg/m³ in two thirds of the room, and water in the rest of it.
    const [low, high] = [lid.boundingBox().min[2], box.boundingBox().max[2]];
    const whole = (box.project().area() * (high - low)) / 1000;
    const printed = box.volume() + lid.volume() + stem.volume();
    const room = whole - (box.volume() + lid.volume()) / 1000;
    assert.ok(printed * PETG + room * (0.67 * 0.05 + 0.33) < whole, `${whole} ml`);
    for (const up of [0, d.reservoir - (high - low) - 0.5])
      for (const other of ["pot", "insert", "stand", "cup"].flatMap(all))
        for (const part of [box, lid, stem])
          assert.ok(
            part
              .translate([0, 0, up + 0.01])
              .intersect(other)
              .volume() < 0.01,
            `${up} mm`,
          );
  }
});

test("without enough water there is none, and the page is told once", async () => {
  const { all, problems } = await made({ reservoir: 10 });
  assert.deepEqual(problems, ["There is not enough water for a float."]);
  assert.deepEqual([all("float").length, all("insert").length, all("stand").length], [0, 1, 1]);
});
