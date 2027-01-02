// The tray that wraps around a pot, for its looks as well: with a reservoir, and in its shapes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { toDesign, WRAP_EDGES } from "../engine/design.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

const made = async (more: object) => {
  const k = await freshKernel();
  const d = toDesign({ diameter: 120, height: 120, water: "cup", cover: true, ...more });
  const { parts, problems } = build(k, d, 2.5);
  assert.deepEqual(problems, []);
  const solids = parts.map((p) => ({ name: p.name, solid: solidOf(k, fitted(p)) }));
  const named = (name: string) => solids.find((s) => s.name === name)?.solid;
  return { k, d, solids, tray: named("saucer"), named };
};
type Made = Awaited<ReturnType<typeof made>>;
/** How high the tray is in a direction, in degrees to the right of the front, above its floor. */
const highAt = ({ k, d, tray }: Made, turn: number) => {
  const slice = k.Manifold.cube([1, 200, 400], true).translate([0, -100, 0]).rotate([0, 0, turn]);
  assert.ok(tray);
  return tray.intersect(slice).boundingBox().max[2] - tray.boundingBox().min[2] - d.floor;
};

for (const wrapEdge of WRAP_EDGES)
  test(`a pot with a reservoir stands in a tray of its own: ${wrapEdge}`, async () => {
    const more = {
      wrapEdge,
      trayHigh: 0.4,
      wrapLow: 0.2,
      wrapWaves: 4,
      wrapFlare: 6,
      wrapThick: 3,
    };
    const all = await made({ ...more, overflow: true });
    const { solids, tray, named } = all;
    assert.ok(tray && named("insert") && named("float"));
    assert.equal(tray.decompose().length, 1);
    for (const [i, a] of solids.entries())
      for (const b of solids.slice(i + 1))
        assert.ok(a.solid.intersect(b.solid).volume() < 1, `${a.name} and ${b.name}`);
    const around = Array.from({ length: 72 }, (_, i) => highAt(all, 5 * i));
    const [low, high] = [Math.min(...around), Math.max(...around)];
    const flat = wrapEdge === "straight";
    // A slant is measured at the top of the tray, and this pot is narrower further down.
    const near = wrapEdge === "slant" ? 6 : 1.5;
    assert.ok(Math.abs(low - (flat ? 48 : 24)) < near, `lowest ${low}`);
    assert.ok(Math.abs(high - (flat ? 48 : 72)) < 1.5, `highest ${high}`);
  });

test("the edge is turned, and the tray is as thick and as wide at its top as it is set", async () => {
  const top = async (wrapTurn: number) => {
    const all = await made({ wrapEdge: "slant", wrapTurn });
    const at = Array.from({ length: 36 }, (_, i) => highAt(all, 10 * i));
    return at.indexOf(Math.max(...at)) * 10;
  };
  const [was, now] = [await top(0), await top(90)];
  assert.ok(Math.abs(((now - was + 360) % 360) - 90) <= 10, `${was}° and ${now}°`);
  const wide = async (more: object) => {
    const { tray } = await made({ wrapEdge: "straight", ...more });
    return tray?.boundingBox().max[0] ?? 0;
  };
  const usual = await wide({});
  assert.ok(Math.abs((await wide({ wrapThick: 5 })) - usual - 3) < 0.1);
  // The rows go on above the edge, so a part of it is cut off.
  const more = (await wide({ wrapFlare: 10 })) - usual;
  assert.ok(more > 8.5 && more < 10, String(more));
});

test("a tray for its looks is only there where no other is, and not between joined pots", async () => {
  for (const water of ["saucer", "tray", "moat"]) {
    const [one, two] = [await made({ water }), await made({ water, cover: false })];
    assert.deepEqual(
      one.solids.map((s) => s.name),
      two.solids.map((s) => s.name),
    );
  }
  assert.equal((await made({ around: 2 })).tray, undefined);
  for (const more of [{ legs: "straight" }, { use: "hang" }, { water: "none", use: "wall" }])
    assert.ok((await made(more)).tray, JSON.stringify(more));
});
