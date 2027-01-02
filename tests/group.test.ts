// Pots that join: they fit, they hold on to each other, and each holds its own water.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { dressed } from "../app/wear.ts";
import { build, type Part } from "../engine/build.ts";
import { CATALOGUE, OUTLINES } from "../engine/catalogue.ts";
import { DEFAULTS, toDesign, type Design } from "../engine/design.ts";
import { FILAMENTS } from "../engine/filaments.ts";
import { alone, group, grouped } from "../engine/group.ts";
import { freshKernel } from "../engine/testing.ts";

const CASES: [keyof typeof OUTLINES, Partial<Design>][] = [
  ["cylinder", { around: 2, texture: "ribs" }],
  [
    "pot",
    { around: 6, texture: "flutes", inlaid: false, wears: { ...DEFAULTS.wears, pattern: 1 } },
  ],
  ["ball", { around: 5, aroundWide: 1, water: "cup" }],
  ["bowl", { around: 1, aroundWide: 1.3, aroundOut: 0.7, rim: "waves" }],
  ["hourglass", { around: 4, aroundOut: 0 }],
  ["pot", { around: 5, section: "star" }],
  ["cylinder", { around: 3, section: "box", diameter: 200 }],
  ["ball", { around: 4, section: "polygon", sides: 6, twist: 40, water: "cord" }],
  ["tub", { around: 2, section: "heart", water: "saucer" }],
  ["bottle", { around: 8, aroundWide: 0.5, twist: 90, texture: "honeycomb" }],
];

/** The next design on a page; `untouched` while nobody has chosen filaments there. */
const asOnPage = (now: Design, was: Design, next: Design, untouched = false, usual = FILAMENTS) =>
  dressed(now, was, next, usual, untouched).design;

test("pots around another touch none, slide in from above, and do not come off sideways", async () => {
  const k = await freshKernel();
  const placed = (p: Part) =>
    "positions" in p.fits ? solidOf(k, p.fits) : solidOf(k, p).translate([...p.fits]);
  for (const [outline, own] of CASES) {
    const what = `${outline} ${own.around}`;
    const d = toDesign({ outline: OUTLINES[outline], height: 110, ...own });
    const { parts, problems } = build(k, d, 3);
    assert.deepEqual(problems, [], what);
    const pot = parts[0] ?? assert.fail(what);
    const middle = placed(pot);
    const sides = parts.filter((p) => p.name === "side").map(placed);
    assert.equal(sides.length, own.around, what);
    const [first = middle, second] = sides;
    for (const side of sides) assert.ok(middle.intersect(side).volume() < 1, what);
    if (second) assert.ok(first.intersect(second).volume() < 1, `${what}: neighbours`);
    for (const up of [2, 9, 20, 60])
      assert.ok(middle.translate([0, 0, up]).intersect(first).volume() < 1, `${what}: up ${up}`);
    const { min, max } = first.boundingBox();
    const [x, y] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
    const long = Math.hypot(x, y) / 2;
    const off = first.translate([x / long, y / long, 0]);
    assert.ok(middle.intersect(off).volume() > 20, `${what}: holds`);
  }
});

test("no slot goes through to the inside of a pot", async () => {
  const k = await freshKernel();
  for (const [outline, own] of CASES) {
    const d = toDesign({ outline: OUTLINES[outline], height: 110, ...own });
    const side = group(k, d, 3).sides[0]?.side ?? assert.fail();
    assert.equal(side.decompose().length, 1, outline);
    // A pot without a hole is a ball that was pushed in.
    assert.equal(side.genus(), 0, outline);
  }
});

test("what cannot join says why, and has no other pots", async () => {
  const k = await freshKernel();
  const d = toDesign({ around: 3, water: "none" });
  assert.ok(grouped(d));
  for (const [own, why] of [
    [{ use: "hang" }, "place"],
    [{ legs: "straight" }, "place"],
    [{ open: "slots" }, "open"],
    [{ leaning: "bow" }, "leans"],
    [{ solid: true }, "vase"],
  ] as const) {
    const other = toDesign({ ...d, ...own });
    assert.equal(alone(other), why);
    assert.ok(!build(k, other, 4).parts.some((p) => p.name === "side"));
  }
});

test("a design of several pots closes them, unless the user has chosen a watering", () => {
  const of = (name: string) => CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);
  const [plainOne, many] = [of("Terracotta"), of("Daisy Chain")];
  const jar = asOnPage(plainOne, plainOne, of("Moon Jar"), true);
  assert.equal(jar.water, "saucer");
  const flower = asOnPage(jar, of("Moon Jar"), many);
  assert.ok(grouped(flower));
  assert.equal(asOnPage(flower, many, of("Moon Jar")).water, "saucer");
  assert.equal(asOnPage({ ...jar, water: "cup" }, of("Moon Jar"), many).water, "cup");
});

test("the clearance is what a dovetail has around it", async () => {
  const k = await freshKernel();
  const slots = [0, 0.15, 0.4].map((aroundPlay) => {
    const d = toDesign({ outline: OUTLINES.cylinder, around: 2, aroundPlay });
    return (group(k, d, 3).sides[0]?.side ?? assert.fail()).volume();
  });
  const [tight = 0, usual = 0, loose = 0] = slots;
  assert.ok(tight > usual && usual > loose);
});
