// A pot of several filaments: what is cut out of it leaves no gap and lies in nothing else.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { worn } from "../engine/filaments.ts";
import { freshKernel, solidOf } from "../engine/testing.ts";
import { changes } from "../engine/takes.ts";
import { mixed, MIXES, type Mix } from "../engine/zones.ts";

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

test("filament changes are counted by layer", () => {
  const box = (low: number, high: number, filament: number) => {
    const positions = new Float32Array(
      [low, high].flatMap((z) => [0, 0, z, 9, 0, z, 9, 9, z, 0, 9, z]),
    );
    const triangles = new Uint32Array([
      ...[0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4],
      ...[1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7],
    ]);
    return { positions, triangles, filament };
  };
  assert.equal(changes([[box(0, 10, 0)]], 0.2), 0);
  assert.equal(changes([[box(0, 10, 0), box(10, 20, 1)]], 0.2), 1);
  // Both in each of ten layers: one change in each.
  assert.equal(changes([[box(0, 2, 0), box(0, 2, 1)]], 0.2), 10);
  assert.equal(changes([[box(0, 2, 0)], [box(0, 2, 1)]], 0.2), 0);
});
