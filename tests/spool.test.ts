// Filaments that change their colour along the spool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { byLayer, LAYER, layerColours } from "../engine/spool.ts";
import { laidFor } from "../engine/takes.ts";
import { freshKernel } from "../engine/testing.ts";

const two = (metres: number) => ({
  name: "",
  colour: "#ff0000",
  cycle: ["#ff0000", "#0000ff"],
  metres,
});

test("each layer takes its share of the filament", async () => {
  const d = toDesign({ outline: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1, 1, 1], diameter: 120 });
  const [pot] = build(await freshKernel(), d, 1).parts;
  assert.ok(pot);
  const laid = laidFor(pot, d);
  const layers = byLayer(pot, laid, false);
  assert.equal(layers.length, Math.round(d.height / LAYER));
  const sum = (from: number, to: number) => layers.slice(from, to).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum(0, layers.length) / laid - 1) < 1e-3);
  // The floor takes more than the wall, and the wall more where it is wider.
  assert.ok(sum(0, 5) > 4 * sum(100, 105));
  assert.ok(sum(500, 550) > 1.4 * sum(50, 100));
});

test("the colour goes on along the spool, over all parts and beds", () => {
  const metre = 1000 * Math.PI * 0.875 ** 2;
  const part = (n: number, from = 0, filament = 0) => ({
    laid: new Float32Array(n).fill(metre / 2),
    from,
    filament,
  });
  const parts = [part(4), part(4, 2), part(2), part(2, 0, 1)];
  const [a, b, c, plain] = layerColours(
    parts,
    [[0, 1, 3], [2]],
    toDesign({
      filaments: [two(4), two(0)]
        .slice(0, 1)
        .concat({ name: "", colour: "#00ff00", cycle: [], metres: 1 }),
    }).filaments,
  );
  // Two parts of half a metre each: a metre for each layer, four of them to the other colour.
  assert.equal(a?.length, 4);
  assert.deepEqual(b, a.slice(2), "what begins higher begins with the colour there");
  assert.equal(c?.length, 2);
  const blue = (colour = "") => Number.parseInt(colour.slice(5), 16);
  assert.ok(blue(a[0]) < blue(a[3]));
  assert.ok(blue(c[0]) > 220, "the second bed goes on where the first ended");
  assert.equal(plain, undefined);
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
