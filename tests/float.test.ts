// The float in the reservoir: it swims, moves freely, and its stem shows how much water is left.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { fitted, freshKernel, solidOf } from "../engine/testing.ts";

const PETG = 0.00127;
const made = async (more: object) => {
  const k = await freshKernel();
  const d = toDesign({ diameter: 140, height: 130, reservoir: 30, water: "cup", ...more });
  const { parts, problems } = build(k, d, 2.5);
  const all = (name: string) =>
    parts.filter((p) => p.name === name).map((p) => solidOf(k, fitted(p)));
  return { k, d, all, problems };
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
    // The stem comes out above the rim even when it is empty.
    assert.ok(stem.boundingBox().max[2] > d.height + 5);
  });

test("the insert still stands on one ring, and every pot around another has a float of its own", async () => {
  const { all, problems } = await made({ around: 3, aroundWater: "cord", water: "cup" });
  assert.deepEqual(problems, []);
  for (const ring of all("stand")) assert.equal(ring.decompose().length, 1);
  assert.deepEqual([all("float").length, all("dipstick").length, all("stand").length], [4, 4, 4]);
});

test("without enough water there is none, and the page is told once", async () => {
  const { all, problems } = await made({ reservoir: 10 });
  assert.deepEqual(problems, ["There is not enough water for a float."]);
  assert.deepEqual([all("float").length, all("insert").length, all("stand").length], [0, 1, 1]);
});
