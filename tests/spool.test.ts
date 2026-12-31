// Filaments that change their colour along the spool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { LAYER, laidFor } from "../engine/takes.ts";
import { freshKernel } from "../engine/testing.ts";
import { byLayer } from "../kit/print/spool.ts";

test("each layer takes its share of the filament", async () => {
  const d = toDesign({ outline: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1, 1, 1], diameter: 120 });
  const [pot] = build(await freshKernel(), d, 1).parts;
  assert.ok(pot);
  const laid = laidFor(pot, d);
  const layers = byLayer(pot, laid, { layer: LAYER, vase: false });
  assert.equal(layers.length, Math.round(d.height / LAYER));
  const sum = (from: number, to: number) => layers.slice(from, to).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum(0, layers.length) / laid - 1) < 1e-3);
  // The floor takes more than the wall, and the wall more where it is wider.
  assert.ok(sum(0, 5) > 4 * sum(100, 105));
  assert.ok(sum(500, 550) > 1.4 * sum(50, 100));
});

test("a design keeps such a filament, and refuses what is none", () => {
  const cycle = ["#e03a3e", "#f58220", "#fdd017", "#4cb648", "#1f7fd1", "#7a3fa0"];
  const metres = 4;
  const [f] = toDesign({ filaments: [{ colour: "#E03A3E", cycle, metres }] }).filaments;
  assert.deepEqual(f, { name: "", colour: "#e03a3e", cycle: [...cycle], metres, finish: "matt" });
  const [odd] = toDesign({
    filaments: [{ colour: "#112233", cycle: ["red", 3], metres: -5 }],
  }).filaments;
  assert.deepEqual([odd?.cycle, odd?.metres], [[], 0.1]);
});
