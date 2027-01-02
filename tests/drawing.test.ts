// Patterns that are drawn, patterns that lie in the wall, pots that lean, and what a design
// of the catalogue takes along.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { dressed } from "../app/wear.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { DEFAULTS, toDesign, type Design } from "../engine/design.ts";
import { inkAt, MOST_PLACES, REPEATS, toDrawing } from "../engine/drawing.ts";
import { FILAMENTS, plain, usualOn } from "../engine/filaments.ts";
import { aside, surface } from "../engine/surface.ts";
import { freshKernel } from "../engine/testing.ts";

const line = { tool: "brush", size: 80, ink: 0, at: [0, 500, 1000, 500] };
const drawn = (own: Record<string, unknown>) =>
  toDesign({ texture: "drawn", drawing: [line], count: 6, rows: 3, ...own });
const styled = (name: string): Design =>
  CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);

/** The next design on a page; `untouched` while nobody has chosen filaments there. */
const asOnPage = (now: Design, was: Design, next: Design, untouched = false, usual = FILAMENTS) =>
  dressed(now, was, next, usual, untouched).design;

test("every way to repeat a drawing meets itself again behind the pot", () => {
  for (const repeat of REPEATS)
    for (const leftwards of [false, true])
      for (const v of [0.13, 0.42, 0.5, 0.77]) {
        const d = drawn({ repeat, leftwards, strands: 3, gap: 1 });
        const what = `${repeat} at ${v}`;
        assert.ok(Math.abs(inkAt(d, 0, v) - inkAt(d, 1, v)) < 1e-6, what);
        assert.ok(Math.abs(inkAt(d, 0.5, v) - inkAt(d, -0.5, v)) < 1e-6, what);
      }
});

test("a line across the tile is a ring, a spiral or a dash, as it is repeated", () => {
  const share = (d: Design, v: number) =>
    Array.from({ length: 360 }, (_, i) => inkAt(d, i / 360, v)).filter((x) => x > 0.5).length / 360;
  assert.equal(share(drawn({ repeat: "all" }), 0.5), 1);
  assert.equal(share(drawn({ repeat: "all" }), 1 / 6), 1);
  assert.equal(share(drawn({ repeat: "around" }), 0.5), 1);
  assert.equal(share(drawn({ repeat: "around" }), 1 / 6), 0);
  assert.ok(Math.abs(share(drawn({ repeat: "once" }), 0.5) - 1 / 6) < 0.02);
  const spiral = share(drawn({ repeat: "diagonal", strands: 2 }), 0.5);
  assert.ok(spiral > 0.05 && spiral < 0.5, String(spiral));
  // It climbs: what is in front at one height is elsewhere at another.
  const d = drawn({ repeat: "diagonal", strands: 1, gap: 2 });
  const from = (v: number) =>
    Array.from({ length: 360 }, (_, i) => i).find((i) => inkAt(d, i / 360, v) > 0.5);
  assert.notEqual(from(0.5), from(0.55));
});

test("the eraser takes away, and another ink takes the place of what is below", () => {
  const over = (tool: string, ink: number) =>
    drawn({ drawing: [line, { tool, size: 200, ink, at: [500, 500] }] });
  assert.ok(inkAt(drawn({}), 1 / 12, 0.5) > 0.9);
  assert.equal(inkAt(over("eraser", 0), 1 / 12, 0.5), 0);
  assert.equal(inkAt(over("brush", 1), 1 / 12, 0.5, 0), 0);
  assert.ok(inkAt(over("brush", 1), 1 / 12, 0.5, 1) > 0.9);
});

test("a drawing from a file holds only strokes, and not without an end", () => {
  assert.deepEqual(toDrawing("x"), []);
  assert.deepEqual(toDrawing([null, { tool: "axe", at: [1, 2] }, { tool: "brush", at: [1] }]), []);
  assert.deepEqual(toDrawing([{ ...line, size: 1e9, at: [0, 0.4, Infinity] }]), [
    { ...line, size: 400, at: [0, 0] },
  ]);
  const long = { ...line, at: Array.from({ length: MOST_PLACES }, () => 1) };
  assert.equal(toDrawing([long, line]).length, 1);
});

test("a flush pattern leaves the wall as it is, and all its colours fill it", async () => {
  const wears = { pattern: 1 };
  const filaments = ["#ffffff", "#ff0000", "#0000ff"].map(plain);
  const drawing = [line, { tool: "brush", size: 90, ink: 1, at: [500, 200] }];
  const flush = drawn({ drawing, inlaid: true, filaments, wears, height: 90, diameter: 90 });
  const s = surface(flush);
  for (const v of [0.2, 0.5, 0.8]) assert.equal(s.outer(0.1, v), s.base(0.1, v));
  const k = await freshKernel();
  const volume = (d: Design) =>
    build(k, d, 2).parts.map((p) => ({ name: p.name, turn: p.turn, v: solidOf(k, p).volume() }));
  const [whole] = volume({ ...flush, texture: "none" });
  const cut = volume(flush);
  assert.deepEqual(
    cut.map((p) => [p.name, p.turn]),
    [
      ["pot", undefined],
      ["pattern", 0],
      ["pattern", 1],
    ],
  );
  const sum = cut.reduce((n, p) => n + p.v, 0);
  assert.ok(Math.abs(sum / (whole?.v ?? 0) - 1) < 0.01);
});

test("a pot that leans keeps its foot and its volume, and one with an insert stands", async () => {
  const k = await freshKernel();
  const d = toDesign({ height: 100, diameter: 80, leaning: "lean", lean: 0.4, leanTo: 90 });
  const [pot] = build(k, d, 3).parts;
  const [upright] = build(k, { ...d, leaning: "none" }, 3).parts;
  assert.ok(pot && upright);
  assert.ok(Math.abs(solidOf(k, pot).volume() / solidOf(k, upright).volume() - 1) < 1e-3);
  assert.ok(pot.size[0] > upright.size[0] + 20 && Math.abs(pot.size[1] - upright.size[1]) < 1);
  for (const leaning of ["lean", "bow", "sway"] as const) {
    assert.deepEqual(aside({ ...d, leaning }, 0).map(Math.abs), [0, 0]);
    // No steeper than 45° anywhere.
    for (let z = 0; z < 100; z++) {
      const at = (h: number) => aside({ ...d, leaning, lean: 0.5 }, h)[0];
      assert.ok(Math.abs(at(z + 1) - at(z)) <= 1.02, `${leaning} at ${z}`);
    }
  }
  assert.deepEqual(aside({ ...d, water: "cup" }, 100), [0, 0]);
});

test("a design brings its colours, unless the user has filaments of their own", () => {
  const [plainOne, blue] = [styled("Terracotta"), styled("Porcelain")];
  const one = asOnPage(plainOne, plainOne, blue, true);
  assert.deepEqual(one.filaments, blue.filaments);
  assert.equal(one.wears.pattern, 1);
  // Back to one that has none.
  const back = asOnPage(one, blue, styled("Moon Jar"));
  assert.deepEqual(back.filaments, FILAMENTS);
  assert.equal(back.wears.pattern, -1);
  // On a page they are those that stand out from it, which nobody has chosen either.
  for (const dark of [true, false]) {
    const there = asOnPage(one, blue, styled("Moon Jar"), false, usualOn(dark, false));
    assert.deepEqual(there.filaments, usualOn(dark, false));
    assert.deepEqual(
      asOnPage(there, plainOne, blue, true, usualOn(dark, false)).filaments,
      blue.filaments,
    );
  }
  // Nobody has chosen those, and so they go on with the page; the same in a file stay.
  const moon = styled("Moon Jar");
  assert.equal(dressed(one, blue, moon, FILAMENTS, false).untouched, true);
  assert.equal(dressed(plainOne, plainOne, moon, FILAMENTS, false).untouched, false);
  const ofFile = asOnPage(plainOne, plainOne, blue);
  assert.deepEqual(ofFile.filaments, FILAMENTS);
  // The user's own stay, and what they lack is added.
  const own = { ...plainOne, filaments: [plain("#123456")], wears: { ...DEFAULTS.wears, text: 0 } };
  const worn = asOnPage(own, plainOne, blue);
  assert.deepEqual(
    worn.filaments.map((f) => f.colour),
    ["#123456", blue.filaments[1]?.colour],
  );
  // So do places the user chose, on a design that has none itself.
  const dipped = { ...plainOne, footZone: 0.4, wears: { ...plainOne.wears, foot: 1 } };
  assert.equal(asOnPage(dipped, plainOne, styled("Moon Jar")).wears.foot, 1);
  // What suits the printer stays, too.
  const fits = { ...plainOne, aroundPlay: 0.05 };
  assert.equal(asOnPage(fits, plainOne, styled("Daisy Chain")).aroundPlay, 0.05);
  // A drawing is never lost.
  assert.deepEqual(asOnPage(drawn({}), plainOne, styled("Doric")).drawing, drawn({}).drawing);
});

test("a second pattern begins where the first ends", () => {
  const d = toDesign({ texture: "ribs", plain: 0.5, rest: "rings", restRows: 7, depth: 3 });
  const s = surface(d);
  const out = (v: number) =>
    Array.from({ length: 200 }, (_, i) => s.outer(i / 200, v) - s.base(i / 200, v));
  const spread = (v: number) => Math.max(...out(v)) - Math.min(...out(v));
  assert.ok(spread(0.8) > 2, "ribs above");
  assert.ok(spread(0.25) < 1e-9 && Math.max(...out(0.5 / 7)) > 2, "rings below");
});

test("cells leave a wall that holds together, and stop at the border of the pattern", async () => {
  const k = await freshKernel();
  const d = toDesign({ open: "cells", openCount: 14, openRows: 4, water: "saucer", height: 110 });
  const volume = (own: Partial<Design>) => {
    const [pot] = build(k, toDesign({ ...d, ...own }), 2.5).parts;
    const solid = solidOf(k, pot ?? assert.fail());
    assert.equal(solid.decompose().length, 1);
    return solid.volume();
  };
  const whole = volume({ open: "none" });
  const all = volume({});
  const part = volume({ texture: "ribs", depth: 0, plain: 0.5, openWithin: true });
  assert.ok(all < 0.75 * whole, String(all / whole));
  assert.ok(part > all && part < 0.95 * whole, String(part / whole));
});

test("a tray with the pattern lets the pot in, and is as high as it should be", async () => {
  const k = await freshKernel();
  for (const trayHigh of [0.2, 0.7]) {
    const d = toDesign({ texture: "thorns", count: 9, rows: 5, depth: 8, water: "wrap", trayHigh });
    const [plainTray, tray] = [false, true].map((trayPattern) => {
      const { parts } = build(k, { ...d, trayPattern }, 2.5);
      const [pot, saucer] = ["pot", "saucer"].map((n) => parts.find((p) => p.name === n));
      if (!pot || !saucer || "positions" in saucer.fits) return assert.fail();
      const [x, y, z] = saucer.fits;
      const placed = solidOf(k, saucer).translate([x, y, z]);
      assert.ok(placed.intersect(solidOf(k, pot)).volume() < 1);
      return solidOf(k, saucer).volume();
    });
    assert.ok((tray ?? 0) > 1.1 * (plainTray ?? 0));
  }
});

test("a design brings the thick wall of its openings, unless the user has chosen one", () => {
  const [plainOne, deep] = [styled("Terracotta"), styled("Coral Reef")];
  const one = asOnPage(plainOne, plainOne, deep, true);
  assert.equal(one.wall, 6);
  assert.equal(asOnPage(one, deep, plainOne).wall, plainOne.wall);
  assert.equal(asOnPage({ ...plainOne, wall: 3 }, plainOne, deep).wall, 3);
});

test("a design brings its tray, unless the user has chosen a watering", () => {
  const [plainOne, bowl] = [styled("Terracotta"), styled("Undertow")];
  const one = asOnPage(plainOne, plainOne, bowl, true);
  assert.equal(one.water, "wrap");
  assert.equal(one.wears.saucer, 1);
  const back = asOnPage(one, bowl, plainOne);
  assert.equal(back.water, "saucer");
  assert.equal(back.wears.saucer, 0);
  // Then the tray is there for its looks, and goes with the design.
  const cup = asOnPage({ ...plainOne, water: "cup" }, plainOne, bowl);
  assert.deepEqual([cup.water, cup.cover, cup.wrapEdge], ["cup", true, "waves"]);
  assert.deepEqual([asOnPage(cup, bowl, plainOne).cover, back.cover], [false, false]);
  // One that was changed stays as it is.
  const mine = asOnPage({ ...plainOne, cover: true, wrapEdge: "straight" }, plainOne, bowl);
  assert.deepEqual([mine.cover, mine.wrapEdge], [true, "straight"]);
});
