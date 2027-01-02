// A pot of several filaments: what is cut out of it leaves no gap and lies in nothing else.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { designFile } from "../app/design-file.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { plain, usualOn, worn } from "../engine/filaments.ts";
import { freshKernel } from "../engine/testing.ts";
import { inks } from "../engine/textures.ts";
import { plainly, wearing } from "../engine/uses.ts";
import { mixed, MIXES, ZONES, zoned, type Mix } from "../engine/zones.ts";
import { filamentFaults } from "../kit/testing/filaments.ts";
import { removed } from "../kit/work/filaments.ts";

const three = [
  { name: "", colour: "#aa2020" },
  { name: "", colour: "#20aa20" },
  { name: "", colour: "#2020aa" },
];
const wears = { pattern: 1, rim: 2, foot: 1, inside: 2, stripes: 1 };
const each: [string, Partial<Design>, string[]][] = [
  ["the pattern", { texture: "knit" }, ["pattern"]],
  ["flat faces", { texture: "facets", count: 11, rows: 6, depth: 8 }, ["pattern", "inside"]],
  ["drips", { zoneEdge: "drips", rim: "waves" }, ["rim", "inside"]],
  ["zigzag", { zoneEdge: "zigzag", section: "star", twist: 90 }, ["rim", "foot"]],
  ["rings", { stripes: "rings" }, ["stripes"]],
  ["waves", { stripes: "waves", stripesInTurn: true }, ["stripes"]],
  ["spirals", { stripes: "upright", stripeTurns: 0.5, twist: 60 }, ["stripes"]],
  ["checks in a tray", { stripes: "checks", water: "tray", height: 140 }, ["stripes", "rim"]],
];
for (const [what, over, zones] of each)
  void test(`${what}: all bodies together are the pot`, async () => {
    const k = await freshKernel();
    const base = { diameter: 110, height: 120, filaments: three, ...over };
    const own = Object.fromEntries(Object.entries(wears).filter(([zone]) => zones.includes(zone)));
    const volume = (d: Design) => {
      const { parts, problems } = build(k, d, 3);
      assert.deepEqual(problems, []);
      const solids = parts.map((p) => solidOf(k, p));
      for (const s of solids) assert.equal(s.status(), "NoError");
      return { parts, solids, sum: solids.reduce((sum, s) => sum + s.volume(), 0) };
    };
    const one = volume(toDesign(base));
    const d = toDesign({ ...base, wears: own });
    const many = volume(d);
    assert.ok(Math.abs(many.sum / one.sum - 1) < 1e-3, `${many.sum} instead of ${one.sum}`);
    for (const zone of zones)
      assert.ok(
        many.parts.some((p) => p.name === zone && p.inPot),
        zone,
      );
    for (const [i, a] of many.parts.entries())
      for (const [n, b] of many.parts.entries())
        if (n > i && b.inPot && !many.parts.slice(i + 1, n + 1).some((p) => !p.inPot)) {
          const both = many.solids[i]?.intersect(many.solids[n] ?? assert.fail()).volume();
          assert.ok((both ?? 1) < 1, `${a.name} and ${b.name} share ${both} mm³`);
        }
    if (d.stripesInTurn) {
      const { of } = worn(many.parts, d);
      const used = of.filter((_, i) => many.parts[i]?.name === "stripes");
      assert.deepEqual(new Set(used), new Set([0, 1, 2]));
    }
  });

test("in vase mode the pot stays one body", async () => {
  const d = toDesign({ solid: true, wears, stripes: "rings", filaments: three });
  assert.equal(build(await freshKernel(), d, 3).parts.length, 1);
});

test("a pot that is nothing but its foot has the foot's filament", async () => {
  const d = toDesign({ wears: { foot: 1 }, footZone: 0.9, height: 40, diameter: 90, rim: "flat" });
  const all = toDesign({ ...d, zoneEdge: "waves", zoneWaves: 2 });
  const { parts } = build(await freshKernel(), { ...all, footZone: 2 }, 3);
  assert.deepEqual([parts.length, parts[0]?.name, worn(parts, d).of], [1, "pot", [1]]);
});

test("every mix gives a pot of several filaments, and leaves nothing of the mix before", async () => {
  const k = await freshKernel();
  const plain = toDesign({ texture: "ribs", filaments: three.slice(0, 1) });
  const before = toDesign({ ...plain, ...mixed(plain, "spiral") });
  for (const mix of Object.keys(MIXES) as Mix[]) {
    const fresh = toDesign({ ...plain, ...mixed(plain, mix) });
    const { parts, problems } = build(k, fresh, 3);
    assert.deepEqual(problems, []);
    assert.deepEqual(new Set(worn(parts, fresh).of), new Set([0, 1]), mix);
    const after = build(k, toDesign({ ...before, ...mixed(before, mix) }), 3).parts;
    assert.deepEqual(
      after.map((p) => [p.name, p.positions.length]),
      parts.map((p) => [p.name, p.positions.length]),
      mix,
    );
  }
});

test("every design can be put into one filament, whatever was on it", async () => {
  const mark = { what: "Fern", look: "inlay" };
  for (const { name, design } of CATALOGUE) {
    const d = plainly(toDesign({ ...design, text: mark }));
    assert.ok(!ZONES.some((zone) => zoned(d, zone)), name);
    assert.equal(d.text.look, "engraved", name);
    assert.equal(new Set(Object.values(d.wears).filter((n) => n >= 0)).size, 1, name);
  }
  const flush = toDesign({ texture: "spots", filaments: three, wears, inlaid: true, text: mark });
  const k = await freshKernel();
  assert.ok(build(k, flush, 3).parts.length > 2);
  assert.equal(build(k, plainly(flush), 3).parts.length, 1);
});

test("what a change of the filaments does to a design leaves nothing unseen", () => {
  const saved = readdirSync("tests/saved")
    .filter((name) => /\d\.json$/.test(name))
    .map(
      (name) => designFile("").read(JSON.parse(readFileSync(`tests/saved/${name}`, "utf8"))).design,
    );
  const four = [...three, plain("#3355aa")];
  const mark = { what: "Fern", look: "inlay" };
  const at = [100, 500, 700, 500];
  const drawing = [0, 1, 2].map((ink) => ({ tool: "brush", size: 90, ink, at }));
  const all = [0, 1, 2, 3].flatMap((n) =>
    [
      { texture: "spots", stripes: "rings" },
      { texture: "drawn", drawing },
      { texture: "drawn", drawing: drawing.slice(1, 2) },
      { texture: "terrazzo", stripes: "checks", stripesInTurn: true },
    ].map((part) =>
      toDesign({
        ...{ filaments: four, inlaid: true, text: mark, picture: { ...mark, convert: "colours" } },
        ...{ ...part, wears: { ...wears, pot: n, pattern: (n + 1) % 4, text: 3, stripes: 3 } },
      }),
    ),
  );
  const faults = filamentFaults(
    wearing,
    [...saved, ...CATALOGUE.map((s) => s.design), ...all],
    [...usualOn(true, false)],
  );
  assert.deepEqual(faults, []);
});

test("a filament that goes leaves its stripes out, engraves its text and keeps the others", () => {
  const four = [...three, plain("#3355aa")];
  const at = [100, 500, 700, 500];
  const drawing = [0, 1, 2].map((ink) => ({ tool: "brush", size: 90, ink, at }));
  const d = toDesign({
    ...{ filaments: four, texture: "drawn", drawing, stripes: "rings" },
    ...{ text: { what: "Fern", look: "inlay" } },
    wears: { ...wears, pot: 0, pattern: 1, rim: 2, foot: 3, text: 3, stripes: 3 },
  });
  const last = removed(wearing, d, 3);
  assert.deepEqual([last.text.look, last.stripes, last.wears.foot], ["engraved", "none", -1]);
  // The stroke that had it is as the pot, counted on from the filament of the pattern.
  assert.deepEqual([last.wears.pattern, last.drawing.map((s) => s.ink)], [1, [0, 1, 2]]);
  const second = removed(wearing, d, 1);
  assert.deepEqual([second.text.look, second.stripes, second.wears.stripes], ["inlay", "rings", 2]);
  assert.deepEqual([second.wears.pattern, second.drawing.map((s) => s.ink)], [0, [0, 1, 2]]);
  assert.equal(removed(wearing, { ...d, inlaid: true }, 3).inlaid, false);
});

test("a flush pattern stays flush while its other filaments are there", () => {
  const at = [100, 500, 700, 500];
  const strokes = (...own: number[]) => own.map((ink) => ({ tool: "brush", size: 90, ink, at }));
  const four = { filaments: [...three, plain("#3355aa")], inlaid: true, text: {} };
  const of = (texture: string, pattern: number, ...own: number[]) =>
    toDesign({
      ...four,
      ...{ texture, drawing: strokes(...own), wears: { ...wears, pot: 0, pattern } },
    });
  const chips = removed(wearing, of("terrazzo", 1), 1);
  assert.ok(chips.inlaid && zoned(chips, "pattern"));
  assert.deepEqual(inks(chips).length, 2);
  // Nothing was drawn in the pattern's own filament, or in the one that goes.
  const others = removed(wearing, of("drawn", 1, 1, 2), 1);
  assert.ok(others.inlaid && zoned(others, "pattern"));
  assert.deepEqual(
    others.drawing.map((s) => (others.wears.pattern + s.ink) % 3),
    [1, 2],
  );
  assert.ok(removed(wearing, of("drawn", 0, 0, 1), 3).inlaid);
  assert.ok(!removed(wearing, of("drawn", 1, 0, 1), 1).inlaid);
  // What is not shown keeps its colours.
  const hidden = of("spots", 1, 0, 1, 2);
  assert.deepEqual(plainly(hidden).drawing, hidden.drawing);
  const colours = ({ drawing, filaments, wears }: Design) =>
    drawing.map((s) => filaments[(wears.pattern + s.ink) % filaments.length]?.colour);
  const last = of("spots", 2, 0, 1, 2);
  const longer = [...last.filaments, plain("#778899")];
  const added = wearing.put(last, longer, (use) => use);
  assert.deepEqual(colours(added), colours(last));
  // The last stroke is in the first filament, past the end of the list.
  assert.deepEqual(colours(removed(wearing, last, 1)), colours(last));
  const [a, , c] = colours(last);
  assert.deepEqual(colours(removed(wearing, last, 3)), [a, last.filaments[0]?.colour, c]);
});
