// What people have saved stays readable. After a new setting, choice or limit, write what is
// promised by the version that is being worked on: node tests/saved.test.ts --write
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { designFile } from "../app/design-file.ts";
import { build } from "../engine/build.ts";
import * as design from "../engine/design.ts";
import { DEFAULTS, LIMITS, toDesign, type Design } from "../engine/design.ts";
import { plain } from "../engine/filaments.ts";
import { COLOURS_FROM, CONVERTS, LOOKS, MARK_LIMITS } from "../engine/marks.ts";
import { freshKernel } from "../engine/testing.ts";
import { REPEATS, STROKE_LIMITS, TOOLS } from "../engine/drawing.ts";
import { MATERIAL_NAMES } from "../kit/print/estimate.ts";
import { EDGES, STRIPES } from "../engine/zones.ts";
import { FINISHES } from "../kit/print/colour.ts";
import { FONTS } from "../kit/print/text.ts";
import {
  promiseFaults,
  savedFaults,
  writePromise,
  writeSamples,
  type Promised,
  type Samples,
} from "../kit/testing/saved.ts";

const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const file = designFile(version.replace("-dev", ""));
const samples: Samples<Design> = {
  folder: "tests/saved",
  ending: ".json",
  open: (bytes) => {
    const { design, lost } = file.read(JSON.parse(new TextDecoder().decode(bytes)));
    if (lost.length > 0) throw new Error(`left out: ${lost.join(", ")}`);
    return design;
  },
  settings: (d) => d,
  measure: async (d) => {
    const [pot] = build(await freshKernel(), d, 3).parts;
    const [width = 0, depth = 0, height = 0] = pot?.size ?? [];
    return { width, depth, height };
  },
  usual: { ...DEFAULTS, filaments: [plain("#c4694a")] },
  without: {},
};

/** Every list to choose from, by what it is for. */
const CHOICES: Record<string, readonly string[]> = {
  form: design.FORMS,
  section: design.SECTIONS,
  morph: design.MORPHS,
  rim: design.RIMS,
  texture: design.TEXTURES,
  water: design.WATERS,
  leaning: design.LEANINGS,
  tool: TOOLS,
  repeat: REPEATS,
  open: design.OPENS,
  legs: design.LEGS,
  use: design.USES,
  aroundWater: design.AROUND_WATERS,
  material: MATERIAL_NAMES,
  zoneEdge: EDGES,
  stripes: STRIPES,
  wrapEdge: design.WRAP_EDGES,
  lightEven: design.EVENS,
  floatOf: design.FLOATS,
  look: LOOKS,
  convert: CONVERTS,
  colourFrom: COLOURS_FROM,
  font: FONTS.map((f) => f.value),
  finish: FINISHES,
};
const within = (part: string, limits: Promised["limits"]) =>
  Object.fromEntries(Object.entries(limits).map(([name, l]) => [`${part}.${name}`, l]));
const PROMISED = "tests/promised.json";
const NOW: Promised = {
  choices: CHOICES,
  limits: { ...LIMITS, ...within("mark", MARK_LIMITS), ...within("stroke", STROKE_LIMITS) },
};

const DRAWN = [
  { tool: "brush", size: 50, ink: 1, at: [100, 200, 600, 700, 1100, 200] },
  { tool: "spray", size: 200, ink: 0, at: [500, 500] },
  { tool: "eraser", size: 30, ink: 0, at: [600, 700, 650, 750] },
];

/** Designs in which nothing is as usual. */
function* unusual(): Generator<Design> {
  const picture =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const own = { invert: true, colours: 5, size: 30, depth: 1.2, around: 40, up: 0.55, times: 2 };
  const wears = Object.fromEntries(
    Object.entries(DEFAULTS.wears).map(([part, n]) => [part, n === 1 ? 0 : 1]),
  );
  const common = {
    filaments: [
      { name: "Sea", colour: "#0b2545", cycle: ["#0b2545", "#13708a"], metres: 7, finish: "silk" },
      { name: "Glass", colour: "#aaccee", cycle: [], metres: 5, finish: "translucent" },
    ],
    ...{ wears, outline: [0.6, 0.7, 0.8, 0.9, 1, 1, 0.95, 0.9, 0.85], smooth: false },
    ...{ stripesInTurn: true, overflow: true },
  };
  const marks = {
    picture: {
      ...{ ...own, what: picture, font: "stencil", convert: "colours", colourFrom: "picture" },
      look: "inlay",
    },
    text: {
      ...{ ...own, what: "Basil", font: "stencil", convert: "edges", colourFrom: "picture" },
      look: "engraved",
    },
  };
  yield toDesign({
    ...common,
    ...{ name: "Every setting", style: "Beehive", height: 140, diameter: 150, section: "flower" },
    ...{ sides: 5, sharp: 0.6, morph: "top", twist: 45, rim: "waves", rimCount: 7, rimHeight: 9 },
    ...{ texture: "ribs", count: 30, rows: 10, depth: 2, seed: 5, plain: 0.1, wall: 2.6 },
    ...{
      floor: 3,
      water: "cup",
      reservoir: 25,
      tubes: 4,
      tubeWidth: 22,
      use: "wall",
      material: "asa",
    },
    ...{ open: "slots", openCount: 14, openRows: 4, bar: 4, bands: 2, bandGap: 9, bandsUp: 0.6 },
    ...{ rimZone: 0.2, footZone: 0.25, zoneEdge: "drips", zoneWaves: 11, stripes: "rings" },
    ...{ stripeCount: 6, stripeRows: 5, stripeWide: 0.4, stripeTurns: 0.5, stripeAround: 30 },
    ...{ leaning: "bow", lean: 0.3, leanTo: -45, plainTilt: 0.2, patternBelow: true },
    ...{ patternWide: 0.7, patternAround: 60, inlaid: true, zoneTilt: 0.5 },
    ...{ repeat: "diagonal", shift: 0.25, strands: 3, gap: 2, leftwards: true },
    ...{ drawUp: 0.4, drawAround: 20, drawing: DRAWN },
    ...{
      rest: "rope",
      restCount: 30,
      restRows: 9,
      openWithin: true,
      ...{ around: 3, aroundWide: 0.6, aroundOut: 0.4, aroundPlay: 0.3, aroundWater: "cord" },
      ...{ hangCount: 5, hangHole: 8, hangBelow: 20, hangStrong: true },
      trayHigh: 0.5,
      trayPattern: true,
      ...{
        floatOf: "box",
        cover: true,
        wrapEdge: "waves",
        wrapLow: 0.2,
        wrapWaves: 7,
        wrapTurn: 30,
      },
      ...{ wrapFlare: 4, wrapThick: 3 },
      ...{ openNarrow: 0.4, openSkin: 0.5, moatHigh: 0.25 },
      ...{ form: "side", windowLow: 0.5, windowHigh: 0.3, windowWide: 0.5, windowAround: 60 },
      ...{ armCount: 3, armGap: 40, armLow: 0.6, armLow3: 0.5, armLow4: 0.6 },
      ...{ armLow5: 0.7, armLow6: 0.8, arches: 3, archWide: 0.4, archDeep: 0.5, innerUp: 12 },
      ...{ stumpUp: 0.4, stumpRough: 0.3 },
      ...{ lightWall: 1.6, lightWide: 45, lightTurned: true, lightEven: "yes" },
      ...{ lightWallSet: true, lightWideSet: true },
      lightBefore: { diameter: 133, height: 155, depth: 1.5 },
      ...{ notch: false, notchWide: 9, notchAround: -90 },
    },
    ...marks,
  });
  yield toDesign({
    ...common,
    ...{ name: "On legs", legs: "splayed", legCount: 5, legHeight: 50, water: "tray" },
    ...{ texture: "knit", section: "star", rim: "zigzag", reservoir: 20 },
  });
  yield toDesign({
    ...{ ...common, name: "With a cup", water: "moat", open: "cells", wall: 4 },
    ...{ openNarrow: 0.6, openSkin: 0.6, moatHigh: 0.3, legs: "feet" },
  });
  yield toDesign({
    ...{ ...common, name: "Two arms", form: "arms", diameter: 50, height: 160, legs: "stump" },
    ...{ armGap: 30, armLow: 0.7, texture: "ribs", count: 20 },
  });
  yield toDesign({
    ...{ ...common, name: "Six arms", form: "arms", armCount: 6, diameter: 30, height: 150 },
    ...{ armGap: 10, armLow: 0.9, armLow3: 0.8, armLow4: 0.7, armLow5: 0.6, armLow6: 0.5 },
  });
  yield toDesign({
    ...{ ...common, name: "In wood", open: "arches", arches: 3, innerUp: 15, water: "saucer" },
    ...{ legs: "stump", legCount: 5, legHeight: 30, stumpUp: 0.4, stumpRough: 0.9 },
  });
  yield toDesign({
    ...{ ...common, name: "A lamp", light: true, lightWall: 1.8, lightWide: 50, notchWide: 12 },
    ...{ notchAround: 45, lightTurned: true, lightEven: "yes", texture: "ribs", open: "cells" },
  });
  yield toDesign({ ...common, name: "Vase", solid: true, texture: "seigaiha", twist: -90 });
  yield toDesign({ ...common, name: "Drawn", texture: "drawn", drawing: DRAWN, count: 5, rows: 2 });
}

if (process.argv.includes("--write")) {
  await writeSamples(
    samples,
    [...unusual()].map((d) => new TextEncoder().encode(JSON.stringify(file.write(d)))),
  );
  writePromise(PROMISED, NOW);
}

test("every file that a version wrote opens as it did, and the newest have every setting", async () => {
  assert.deepEqual(await savedFaults(samples), []);
});

test("no choice goes, no limit becomes narrower, and every new one is promised", () => {
  assert.deepEqual(promiseFaults(PROMISED, NOW), []);
});

test("a pot of another shape than round has none around it in a file from before it could", () => {
  const good = file.write({ ...DEFAULTS, section: "star", around: 3 });
  assert.equal(file.read(good).design.around, 3);
  const { moatHigh: _, ...before } = good.design;
  const old = file.read({ ...good, design: before });
  assert.deepEqual([old.design.around, old.lost], [0, []]);
  assert.equal(file.read({ ...good, design: { ...before, section: "round" } }).design.around, 3);
});

test("what is of another program, damaged or newer is refused", () => {
  const good = file.write(DEFAULTS);
  assert.throws(() => file.read({ design: {} }), /holds no design/);
  assert.throws(() => file.read({ ...good, program: "Other" }), /holds no design/);
  assert.throws(() => file.read({ ...good, design: 1 }), /holds no design/);
  assert.throws(() => file.read({ ...good, format: 99 }), /newer version/);
  assert.deepEqual(file.read({ ...good, design: { ...DEFAULTS, glow: 1 } }).lost, ["glow"]);
});
