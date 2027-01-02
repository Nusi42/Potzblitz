// Shades to put over a light: every one is a wall around it and nothing else.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { DEFAULTS, evenly, lined, settled, toDesign, type Design } from "../engine/design.ts";
import { AIR, hintsOf } from "../engine/lamp.ts";
import { canLight, LAMPS, lampOf, lamps } from "../engine/lamps.ts";
import { laidFor } from "../engine/takes.ts";
import { freshKernel } from "../engine/testing.ts";
import { TIPSY } from "../engine/tipping.ts";
import { plainPot } from "../engine/uses.ts";

const LIGHT = { ...DEFAULTS, light: true };
const SHARES = 4;
for (let share = 0; share < SHARES; share++)
  test(`every lamp is one closed wall around its light (${share + 1} of ${SHARES})`, async () => {
    for (const { name, design } of lamps().filter((_, i) => i % SHARES === share)) {
      const k = await freshKernel();
      assert.deepEqual(toDesign(design), design, `${name}: within the limits`);
      const { parts, problems, lamp, tips = 0 } = build(k, plainPot(design), 1.5);
      assert.deepEqual(problems, [], name);
      assert.equal(parts.length, 1, name);
      const [part] = parts;
      assert.ok(part && lamp, name);
      const wall = solidOf(k, part);
      assert.equal(wall.status(), "NoError", name);
      assert.equal(wall.decompose().length, 1, `${name} is in pieces`);
      const { fits } = part;
      assert.ok(!("positions" in fits));
      const stands = wall.translate([...fits]);
      assert.ok(Math.abs(stands.boundingBox().min[2]) < 0.01, `${name} stands on its foot`);
      // The light goes in from below, and warm air gets out above.
      const light = k.Manifold.cylinder(30, design.lightWide / 2 + AIR - 0.1);
      assert.ok(stands.intersect(light).volume() < 0.01, `${name}: no room for its light`);
      assert.ok(lamp.top > 20, `${name}: ${lamp.top}`);
      const way = k.Manifold.cylinder(900, 5).translate([0, 0, -100]);
      if (design.leaning === "none")
        assert.ok(stands.intersect(way).volume() < 0.01, `${name} is closed above or below`);
      for (const { what } of hintsOf(design, lamp))
        assert.ok(what === "narrow top" || what === "infill", `${name}: ${what}`);
      assert.ok(tips > TIPSY, `${name}: ${tips.toFixed(1)}°`);
      if (design.open !== "none") continue;
      // With a third of it gone from both sides, the wall still goes all around. In deep folds
      // the corners that it is made of take a little more.
      for (const v of [0.3, 0.6]) {
        const cut = stands
          .slice(v * design.height)
          .offset((evenly(design) ? -0.2 : -0.33) * design.lightWall, "Round", 2, 24);
        assert.equal(cut.numContour(), 2, `${name}: the wall is thin at ${v}`);
      }
    }
  });

test("the wall is no thinner below a rim that goes up and down", async () => {
  for (const name of ["Scallop Shell", "Tulip", "Drama Queen", "Night Owl", "Chess Tower"]) {
    const k = await freshKernel();
    const design = lamps().find((l) => l.name === name)?.design;
    assert.ok(design, name);
    const [part] = build(k, plainPot(design), 1.5).parts;
    assert.ok(part && !("positions" in part.fits), name);
    const stands = solidOf(k, part).translate([...part.fits]);
    for (const v of [0.94, 0.97, 1, 1.02, 1.04]) {
      const cut = stands.slice(v * design.height);
      const pieces = cut.decompose().filter((p) => p.area() > 3).length;
      const thinner = cut.offset(-0.35 * design.lightWall, "Round", 2, 24);
      const left = thinner.decompose().filter((p) => p.area() > 0.3).length;
      assert.ok(left <= pieces && left > 0, `${name} falls apart at ${v}: ${pieces}, ${left}`);
    }
  }
});

test("a lamp in several filaments is cut like one in a single one", async () => {
  for (const name of ["Lighthouse", "Bedtime Story", "Layer Cake", "Cow"]) {
    const k = await freshKernel();
    const design = lamps().find((l) => l.name === name)?.design;
    assert.ok(design, name);
    const volume = (d: Design) => {
      const { parts, problems } = build(k, d, 2);
      assert.deepEqual(problems, []);
      return { n: parts.length, all: parts.reduce((n, p) => n + solidOf(k, p).volume(), 0) };
    };
    const [own, one] = [volume({ ...design, inlaid: false }), volume(plainPot(design))];
    assert.ok(own.n > 1, name);
    assert.ok(Math.abs(own.all / one.all - 1) < 0.01, `${name}: ${own.all} and ${one.all}`);
  }
});

test("its wall is as thick as asked for, and even where the inside follows the pattern", async () => {
  const k = await freshKernel();
  const thick = (more: Partial<Design>, step: number) => {
    const d = { ...LIGHT, outline: DEFAULTS.outline.map(() => 1), notch: false, ...more };
    const part = build(k, d, step).parts[0];
    assert.ok(part);
    const cut = solidOf(k, part).slice(0.47 * d.height);
    const around = cut.toPolygons().reduce((sum, ring) => {
      const long = (p: readonly number[], q: readonly number[]) =>
        Math.hypot((p[0] ?? 0) - (q[0] ?? 0), (p[1] ?? 0) - (q[1] ?? 0));
      return sum + ring.reduce((n, p, i) => n + long(p, ring[(i + 1) % ring.length] ?? p), 0);
    }, 0);
    return cut.area() / (around / 2);
  };
  // However many columns there are.
  for (const diameter of [119, 120, 121, 122])
    for (const lightWall of [0.6, 1.2, 3])
      assert.ok(Math.abs(thick({ diameter, lightWall }, 3) - lightWall) < 0.03);
  const ribs = { texture: "ribs", count: 12, depth: 8 } as const;
  assert.ok(Math.abs(thick({ ...ribs, lightEven: "yes" }, 1) - 1.2) < 0.15);
  assert.ok(thick({ ...ribs, lightEven: "no" }, 1) > 3);
  // By itself it does where the pattern is deep.
  assert.ok(Math.abs(thick(ribs, 1) - 1.2) < 0.15);
});

test("a notch lets the cable out at the back, or where one wants", async () => {
  const k = await freshKernel();
  const at = (notchAround: number, [x, y]: [number, number], more: Partial<Design> = {}) => {
    const d = { ...LIGHT, notchWide: 10, notchAround, ...more };
    const part = build(k, d, 2).parts[0];
    assert.ok(part);
    const plug = k.Manifold.cube([8, 8, 6], true).translate([x, y, 3.5]);
    return solidOf(k, part).intersect(plug).volume();
  };
  const r = 0.72 * 60 - 0.6;
  assert.ok(at(180, [0, r]) < 0.01);
  assert.ok(at(180, [0, -r]) > 20);
  assert.ok(at(0, [0, -r]) < 0.01);
  assert.ok(at(90, [r, 0]) < 0.01);
  assert.ok(at(180, [0, r], { notch: false }) > 20);
  // Openings begin above it.
  const { parts } = build(k, { ...LIGHT, notchWide: 30, open: "slots" }, 2);
  assert.equal(parts.length, 1);
  assert.equal(parts[0] && solidOf(k, parts[0]).decompose().length, 1);
});

test("what is for plants is away in a lamp, and back when it is a pot again", async () => {
  const pot = toDesign({
    ...{ water: "cup", legs: "splayed", use: "hang", around: 3, form: "side", cover: true },
    ...{ open: "honeycomb", wall: 3, floor: 4, morph: "top", section: "star" },
  });
  const lamp = { ...pot, light: true, lightTurned: true };
  const now = settled(lamp);
  assert.deepEqual(
    [now.water, now.legs, now.use, now.around, now.form, now.cover, now.wall, now.morph],
    ["none", "none", "stand", 0, "top", false, 1.2, "bottom"],
  );
  assert.deepEqual(now.outline, pot.outline.toReversed());
  assert.deepEqual(settled(now), now, "settled twice");
  assert.equal(lined(now), false);
  const k = await freshKernel();
  for (const open of ["honeycomb", "arches"] as const) {
    const built = build(k, { ...lamp, open }, 3);
    assert.deepEqual([built.problems, built.parts.length, built.holds], [[], 1, 0]);
  }
  assert.deepEqual(settled({ ...lamp, light: false }), settled({ ...pot, lightTurned: true }));
});

test("in vase mode it stays a full solid for the slicer, without a notch", async () => {
  const k = await freshKernel();
  const d = { ...LIGHT, solid: true };
  const { parts, lamp } = build(k, d, 2);
  const [part] = parts;
  assert.ok(part && lamp?.wall);
  assert.equal(solidOf(k, part).genus(), 0);
  assert.ok(lamp.room > 80 && lamp.room < 0.72 * 120 + 5);
  assert.ok(laidFor(part, d) < laidFor(part, { ...d, light: false }), "it has no bottom");
  assert.deepEqual(
    hintsOf(d, lamp).map((h) => h.what),
    ["close", "vase"],
  );
});

test("air is held back by a neck below a wider rim, too", async () => {
  const outline = [1, 1, 1, 1, 0.9, 0.6, 0.2, 0.5, 0.9];
  const { lamp } = build(await freshKernel(), { ...LIGHT, diameter: 120, outline }, 3);
  assert.ok(lamp && lamp.top < 30, String(lamp?.top));
  assert.ok(hintsOf({ ...LIGHT, outline }, lamp).some(({ what }) => what === "narrow top"));
});

test("hints say what does not go well with a light", () => {
  const lamp = { room: 100, top: 60, at: [0, 0, 25] } as const;
  const hints = (d: Partial<Design>, more = {}) =>
    hintsOf({ ...LIGHT, ...d }, { ...lamp, ...more }).map((h) => h.what);
  assert.deepEqual(hints({}), []);
  assert.deepEqual(hints({ lightWide: 101 }), ["too wide"]);
  assert.deepEqual(hints({ lightWide: 85 }), ["close"]);
  assert.deepEqual(hints({}, { top: 20 }), ["narrow top"]);
  // In vase mode there are no shadows; facets are seen by their edges.
  assert.deepEqual(hints({ solid: true, texture: "cat" }), ["even", "vase"]);
  assert.deepEqual(hints({ solid: true, texture: "facets" }), ["vase"]);
  assert.deepEqual(hints({ texture: "ribs", depth: 1 }), ["infill"]);
  assert.deepEqual(hints({ texture: "ribs", depth: 9, lightEven: "yes" }), []);
  assert.deepEqual(hints({ lightWall: 2 }), ["infill"]);
});

test("as long as nobody said how wide the light is, it is told what fits", () => {
  const at = [0, 0, 25] as const;
  const hints = (room: number, said: boolean) => hintsOf(LIGHT, { room, top: 60, at }, said);
  assert.deepEqual(hints(69.5, false), [{ what: "up to", wide: 49 }]);
  assert.deepEqual(hints(80, false), [{ what: "up to", wide: 60 }]);
  assert.deepEqual(hints(90, false), []);
  assert.deepEqual(hints(69.5, true), [{ what: "too wide", wide: 70, room: 69.5 }]);
  // So little room is of no use to anybody.
  assert.equal(hints(30, false)[0]?.what, "too wide");
});

test("nearly every design can be a lamp, and lamps have names of their own", () => {
  const left = CATALOGUE.filter((s) => !canLight(s)).map((s) => s.name);
  assert.deepEqual(left.length, 10, left.join());
  const names = [...LAMPS, ...CATALOGUE].map((s) => s.name);
  assert.equal(new Set(names).size, names.length);
  for (const s of CATALOGUE) assert.equal(s.design.light, false);
  const cat = CATALOGUE.find((s) => s.name === "Cat");
  assert.ok(cat);
  assert.deepEqual([evenly(lampOf(cat)), lampOf(cat).depth], [false, 2]);
});
