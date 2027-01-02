// The small print for the clearance of the joints: what fits there fits on the pots.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { unzip } from "../kit/print/zip.ts";
import type { Part } from "../engine/build.ts";
import { DEFAULTS, toDesign } from "../engine/design.ts";
import { fileOf } from "../engine/files.ts";
import { fitTest } from "../engine/fittest.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

const k = await freshKernel();
const placed = (p: Part) => solidOf(k, fitted(p));

test("the dovetail slides into every slot from above, with the clearance written on it", () => {
  for (const aroundPlay of [0, 0.15, 0.5]) {
    const [first, ...slots] = fitTest(k, toDesign({ aroundPlay }));
    const tongue = placed(first ?? assert.fail());
    assert.equal(tongue.decompose().length, 1);
    // It stands on its wall, not on the tip of the dovetail.
    assert.ok(Math.abs(tongue.boundingBox().min[2]) < 1e-3);
    assert.ok(tongue.slice(0.1).area() > 80);
    assert.equal(slots.length, 5);
    assert.ok(slots.some((p) => p.called === `clearance ${aroundPlay}`));
    for (const slot of slots) {
      const what = slot.called ?? "";
      const value = Number(what.split(" ")[1]);
      const it = placed(slot);
      assert.equal(it.status(), "NoError", what);
      assert.equal(it.decompose().length, 1, what);
      assert.ok(Math.abs(it.boundingBox().min[2]) < 1e-3, what);
      for (const up of [0, 3, 10, 25])
        assert.ok(it.intersect(tongue.translate([0, 0, up])).volume() < 0.01, `${what}: up ${up}`);
      // So far it moves to the side and no further, and it does not come off to the front.
      const aside = (by: number) => it.intersect(tongue.translate([by, 0, 0])).volume();
      if (value > 0) assert.ok(aside(0.95 * value) < 0.01, `${what}: moves`);
      assert.ok(aside(1.4 * value + 0.05) > 0.1, `${what}: stops`);
      assert.ok(it.intersect(tongue.translate([0, 3, 0])).volume() > 5, `${what}: holds`);
    }
  }
});

test("its files are named by the clearance, and are printed in one filament", async () => {
  const d = toDesign({ wears: { ...DEFAULTS.wears, side: 1 } });
  const bed = { bedWidth: 220, bedDepth: 220 };
  const parts = fitTest(k, d);
  const names = [...(await unzip((await fileOf("stl", "Fit", parts, bed, d)).bytes)).keys()];
  const values = [0, 0.05, 0.1, 0.15, 0.2].map((v) => `Fit clearance ${v}.stl`);
  assert.deepEqual(names, ["Fit dovetail.stl", ...values]);
  assert.equal(
    (await fileOf("3mf", "Fit", parts, { ...bed, oneFilament: true }, d)).name,
    "Fit.3mf",
  );
});
