// Filaments that change their colour along the spool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { LAYER, laidFor, SHELL } from "../engine/takes.ts";
import { freshKernel } from "../engine/testing.ts";
import { PURGED } from "../kit/print/estimate.ts";
import { byLayer, layerColours } from "../kit/print/spool.ts";

test("each layer takes its share of the filament", async () => {
  const d = toDesign({ outline: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1, 1, 1], diameter: 120 });
  const [pot] = build(await freshKernel(), d, 1).parts;
  assert.ok(pot);
  const laid = laidFor(pot, d);
  const { all: layers, outer } = byLayer(pot, laid, { layer: LAYER, shell: SHELL, vase: false });
  assert.equal(layers.length, Math.round(d.height / LAYER));
  const sum = (from: number, to: number) => layers.slice(from, to).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum(0, layers.length) / laid - 1) < 1e-3);
  // Of a wall only the outermost line is seen from outside, not the whole layer.
  const seen = outer[300] ?? 0;
  assert.ok(seen > 0.1 && seen < 0.3, `${seen}`);
  // The floor takes more than the wall, and the wall more where it is wider.
  assert.ok(sum(0, 5) > 4 * sum(100, 105));
  assert.ok(sum(500, 550) > 1.4 * sum(50, 100));
});

test("a rainbow runs on with what is purged, but only where filaments take turns", async () => {
  const d = toDesign({ diameter: 120, height: 60 });
  const [pot] = build(await freshKernel(), d, 1.5).parts;
  assert.ok(pot);
  const laid = byLayer(pot, laidFor(pot, d), { layer: LAYER, shell: SHELL, vase: false });
  const rainbow = { colour: "#e03a3e", cycle: ["#e03a3e", "#4cb648", "#1f7fd1"], metres: 5 };
  const plain = { colour: "#ffffff", cycle: [], metres: 5 };
  const colours = (second: number, purged: number) =>
    layerColours(
      [0, second].map((filament) => ({ laid, from: 0, filament })),
      [[0, 1]],
      [rainbow, plain],
      purged,
    )[0];
  assert.notDeepEqual(colours(1, PURGED), colours(1, 0));
  assert.deepEqual(colours(0, PURGED), colours(0, 0));
});

test("the colour changes within a layer, the more the shorter it is on the spool", async () => {
  const d = toDesign({ diameter: 200, height: 60 });
  const [pot] = build(await freshKernel(), d, 1.5).parts;
  assert.ok(pot);
  const laid = byLayer(pot, laidFor(pot, d), { layer: LAYER, shell: SHELL, vase: false });
  const across = (metres: number) => {
    const spool = { colour: "#ff0000", cycle: ["#ff0000", "#0000ff"], metres };
    const runs = layerColours([{ laid, from: 0, filament: 0 }], [[0]], [spool], 0)[0];
    if (!runs) return assert.fail();
    const red = Array.from({ length: runs.steps }, (_, i) => runs.data[4 * i * runs.layers] ?? 0);
    return Math.max(...red) - Math.min(...red);
  };
  assert.ok(across(0.2) > 200);
  assert.ok(across(50) < 40);
});

test("a design keeps such a filament, and refuses what is none", () => {
  const cycle = ["#e03a3e", "#f58220", "#fdd017", "#4cb648", "#1f7fd1", "#7a3fa0"];
  const metres = 4;
  const [f] = toDesign({ filaments: [{ colour: "#E03A3E", cycle, metres }] }).filaments;
  assert.deepEqual(f, { name: "", colour: "#e03a3e", cycle: [...cycle], metres, finish: "matt" });
  const [odd] = toDesign({
    filaments: [{ colour: "#112233", cycle: ["red", 3], metres: -5 }],
  }).filaments;
  assert.deepEqual([odd?.cycle, odd?.metres], [[], 0.05]);
});
