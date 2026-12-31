// What people have saved stays readable. After a new setting, choice or limit, write what is
// promised by the version that is being worked on: node tests/saved.test.ts --write
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { designFile } from "../app/design-file.ts";
import { build } from "../engine/build.ts";
import * as design from "../engine/design.ts";
import { DEFAULTS, LIMITS, toDesign, type Design } from "../engine/design.ts";
import { plain } from "../engine/filaments.ts";
import { COLOURS_FROM, CONVERTS, LOOKS, MARK_LIMITS } from "../engine/marks.ts";
import { freshKernel } from "../engine/testing.ts";
import { REPEATS, STROKE_LIMITS, TOOLS } from "../engine/drawing.ts";
import { MATERIALS } from "../engine/strength.ts";
import { EDGES, STRIPES } from "../engine/zones.ts";
import { FINISHES } from "../kit/print/colour.ts";
import { FONTS } from "../kit/print/text.ts";
import { savedFaults, writeSamples, type Samples } from "../kit/testing/saved.ts";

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
  material: MATERIALS,
  zoneEdge: EDGES,
  stripes: STRIPES,
  look: LOOKS,
  convert: CONVERTS,
  colourFrom: COLOURS_FROM,
  font: FONTS.map((f) => f.value),
  finish: FINISHES,
};
type Limits = Record<string, readonly [number, number]>;
interface Promised {
  choices: Record<string, readonly string[]>;
  limits: Limits;
  mark: Limits;
  stroke?: Limits;
}
const PROMISED = "tests/choices.json";
const promised = (): Promised => JSON.parse(readFileSync(PROMISED, "utf8")) as Promised;
/** What a file may have that this version would change or leave out. */
function broken(): string[] {
  const { choices, limits, mark, stroke = {} } = promised();
  const out = Object.entries(choices).flatMap(([name, all]) =>
    all.filter((v) => !CHOICES[name]?.includes(v)).map((v) => `${name} has no ${v} any more`),
  );
  for (const [was, now] of [
    [limits, LIMITS],
    [mark, MARK_LIMITS],
    [stroke, STROKE_LIMITS],
  ] as [Limits, Limits][])
    for (const [name, [min, max]] of Object.entries(was)) {
      const [low, high] = now[name] ?? [Infinity, -Infinity];
      if (low > min || high < max) out.push(`${name} is narrower than ${min} to ${max}`);
    }
  return out;
}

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
    },
    ...marks,
  });
  yield toDesign({
    ...common,
    ...{ name: "On legs", legs: "splayed", legCount: 5, legHeight: 50, water: "tray" },
    ...{ texture: "knit", section: "star", rim: "zigzag", reservoir: 20 },
  });
  yield toDesign({ ...common, name: "Vase", solid: true, texture: "seigaiha", twist: -90 });
  yield toDesign({ ...common, name: "Drawn", texture: "drawn", drawing: DRAWN, count: 5, rows: 2 });
}

if (process.argv.includes("--write")) {
  await writeSamples(
    samples,
    [...unusual()].map((d) => new TextEncoder().encode(JSON.stringify(file.write(d)))),
  );
  const gone = existsSync(PROMISED) && JSON.stringify(broken()) !== "[]" ? broken() : [];
  if (gone.length > 0) throw new Error(gone.join("; "));
  const all: Promised = {
    choices: CHOICES,
    limits: LIMITS,
    mark: MARK_LIMITS,
    stroke: STROKE_LIMITS,
  };
  writeFileSync(PROMISED, `${JSON.stringify(all, null, 2)}\n`);
}

test("every file that a version wrote opens as it did, and the newest have every setting", async () => {
  assert.deepEqual(await savedFaults(samples), []);
});

test("no choice goes, no limit becomes narrower, and every new one is promised", () => {
  assert.deepEqual(broken(), []);
  const now = JSON.parse(
    JSON.stringify({
      choices: CHOICES,
      limits: LIMITS,
      mark: MARK_LIMITS,
      stroke: STROKE_LIMITS,
    }),
  ) as Promised;
  assert.deepEqual(promised(), now, "write anew: node tests/saved.test.ts --write");
});

test("what is of another program, damaged or newer is refused", () => {
  const good = file.write(DEFAULTS);
  assert.throws(() => file.read({ design: {} }), /holds no design/);
  assert.throws(() => file.read({ ...good, program: "Other" }), /holds no design/);
  assert.throws(() => file.read({ ...good, design: 1 }), /holds no design/);
  assert.throws(() => file.read({ ...good, format: 99 }), /newer version/);
  assert.deepEqual(file.read({ ...good, design: { ...DEFAULTS, glow: 1 } }).lost, ["glow"]);
});
