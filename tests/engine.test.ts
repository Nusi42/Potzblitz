// The catalogue, walls and the insert. closed-*.test.ts build all designs.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE, KINDS } from "../engine/catalogue.ts";
import { DEFAULTS, toDesign } from "../engine/design.ts";
import { shell } from "../engine/shell.ts";
import { freshKernel } from "../engine/testing.ts";
import { SHARES } from "./closed.ts";

test("the catalogue has a hundred designs, all different", () => {
  assert.ok(CATALOGUE.length >= 100);
  assert.equal(new Set(CATALOGUE.map((s) => s.name)).size, CATALOGUE.length);
  const looks = CATALOGUE.map((s) => JSON.stringify({ ...s.design, style: "" }));
  assert.equal(new Set(looks).size, CATALOGUE.length);
  assert.deepEqual([...new Set(CATALOGUE.map((s) => s.kind))].sort(), [...KINDS].sort());
  for (let i = 0; i < SHARES; i++) assert.ok(existsSync(`tests/closed-${i}.test.ts`));
});

test("walls keep their thickness in corners, folds and twists", () => {
  for (const name of ["Terracotta", "Clover", "Heartthrob", "Triangle Trouble", "Drama Queen"]) {
    const design = CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);
    const m = shell({ ...design, wall: 2 }, 1.2);
    const outside = shell({ ...design, solid: true }, 1.2).positions.length / 3 - 2;
    const at = (i: number) => m.positions.subarray(3 * i, 3 * i + 3) as unknown as number[];
    let least = Infinity;
    for (let i = outside + 1; i < m.positions.length / 3 - 1; i += 97) {
      const [x = 0, y = 0, z = 0] = at(i);
      if (z > m.top - 3) continue;
      for (let o = 0; o < outside; o++) {
        const [a = 0, b = 0, c = 0] = at(o);
        least = Math.min(least, Math.hypot(x - a, y - b, z - c));
      }
    }
    assert.ok(least > 1.6 && least < 3, `${name}: ${least}`);
  }
});

test("the insert goes in and stands on its ring above the water", async () => {
  const k = await freshKernel();
  const design = toDesign({ water: "cup", reservoir: 30 });
  const { parts, water, problems } = build(k, design, 2);
  assert.deepEqual(problems, []);
  assert.deepEqual(
    parts.map((p) => p.name),
    ["pot", "insert", "stand", "cup", "float", "dipstick"],
  );
  assert.ok(water > 150 && water < 400, String(water));
  const [pot, insert, stand] = parts.map((p) => solidOf(k, p));
  if (!pot || !insert || !stand) assert.fail();
  for (const up of [0.05, 20, 60])
    assert.ok(
      pot.intersect(insert.translate([0, 0, design.floor + 30 + up])).volume() < 1e-3,
      `the insert touches the pot ${up} mm up`,
    );
  assert.ok(pot.intersect(stand.translate([0, 0, design.floor + 0.05])).volume() < 1e-3);
  assert.equal(parts[2]?.size[2], 30);
});

test("where no insert goes in, the pot comes alone and says why", async () => {
  const bottle = CATALOGUE.find((s) => s.name === "Pear Bottle")?.design ?? assert.fail();
  const { parts, problems } = build(await freshKernel(), { ...bottle, water: "cup" }, 3);
  assert.deepEqual(problems, ["The opening is too narrow for an insert."]);
  assert.deepEqual(
    parts.map((p) => p.name),
    ["pot"],
  );
});

test("an open pot without a reservoir says that its inner pot is missing", async () => {
  const bottle = CATALOGUE.find((s) => s.name === "Pear Bottle")?.design ?? assert.fail();
  const { problems } = build(await freshKernel(), { ...bottle, water: "none", open: "slots" }, 3);
  assert.deepEqual(problems, ["An inner pot does not fit into this one."]);
});

test("a wall pot with openings says that its inner pot is missing", async () => {
  const k = await freshKernel();
  const { problems } = build(k, { ...DEFAULTS, use: "wall", open: "rounds", water: "none" }, 4);
  assert.deepEqual(problems, ["An inner pot does not fit into this one."]);
});

test("a design from a file is always one that can be built", () => {
  assert.deepEqual(toDesign(undefined), DEFAULTS);
  assert.deepEqual(
    toDesign({ height: 1e9, diameter: "x", section: "?", outline: [1, 2], count: 7.4, other: 1 }),
    { ...DEFAULTS, height: 500, count: 7 },
  );
  for (const { design } of CATALOGUE) assert.deepEqual(toDesign(design), design);
});
