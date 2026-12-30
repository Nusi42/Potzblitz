import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { DEFAULTS, toDesign } from "../engine/design.ts";
import { areaVector } from "../kit/print/stl.ts";

test("the solid is closed, faces outwards and has its size", () => {
  const solid = build({ width: 4, depth: 3, height: 2 });
  let volume = 0;
  for (let t = 0; t < solid.triangles.length; t += 3) {
    const at = 3 * (solid.triangles[t] ?? 0);
    areaVector(solid, t).forEach((v, k) => (volume += (v * (solid.positions[at + k] ?? 0)) / 6));
  }
  assert.ok(Math.abs(volume - 24) < 1e-6);
});

test("a design from a file is always one that can be built", () => {
  assert.deepEqual(toDesign(undefined), DEFAULTS);
  assert.deepEqual(toDesign({ width: 1e9, depth: "x", other: 1 }), { ...DEFAULTS, width: 500 });
});
