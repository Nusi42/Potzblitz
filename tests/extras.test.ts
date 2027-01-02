// The parts that go together: the hidden tray, the tray around, legs, tubes, inner pots.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build, type PartName } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { SHUT, grooves } from "../engine/extras.ts";
import { surface } from "../engine/surface.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

const styled = (name: string): Design =>
  CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);
const made = async (d: Design, step = 2) => {
  const k = await freshKernel();
  const { parts, problems } = build(k, d, step);
  assert.deepEqual(problems, []);
  const part = (name: PartName) => {
    const p = parts.find((p) => p.name === name) ?? assert.fail(`no ${name}`);
    return Object.assign(solidOf(k, p), { size: p.size });
  };
  return { parts, part, k };
};

for (const name of ["Terracotta", "Dipped", "Lantern"])
  test(`${name}: the hidden tray goes on, turns shut and stays`, async () => {
    const d = toDesign({ ...styled(name), water: "tray", reservoir: 20 });
    // As fine as a file: the corners of a coarser seam touch when turned.
    const { part } = await made(d, 0.8);
    const [pot, tray] = [part("pot"), part("tray")];
    // The pot stands on its plug, 20 mm above the tray's floor.
    const at = (up: number, turn = 0) =>
      tray.intersect(pot.rotate([0, 0, turn]).translate([0, 0, d.floor + 20 + up])).volume();
    for (const up of [0.1, 2, 4, 6, 9]) assert.ok(at(up, -SHUT) < 0.5, `open, ${up} mm up`);
    for (const turn of [-30, -20, -10]) assert.ok(at(0.1, turn) < 0.5, `turned by ${turn}`);
    assert.ok(at(0.05) < 0.5, "no room when shut");
    assert.ok(at(1.5) > 5, "it comes off when shut");
    // In print, 0.6 mm of play rattled. Turned on a little, there is none.
    assert.ok(at(0.3) > 0.5, "it rattles when shut");
    assert.ok(at(0.05, 7) > 0.2, "it never gets tight");
    assert.ok(at(0.05, 1) < 0.2, "it is tight too early");
  });

test("the tray around takes the pot from above", async () => {
  for (const name of ["Terracotta", "Beehive Lounge"]) {
    const d = toDesign({ ...styled(name), water: "wrap" });
    const { parts, k } = await made(d);
    const [pot, tray] = ["pot", "saucer"].map((n) => parts.find((p) => p.name === n));
    assert.ok(pot && tray);
    // A tray cut at a slant is not centred over its floor; its lowest corners are.
    const xs = [0, 1].map((axis) => {
      const low: number[] = [];
      for (let i = 0; i < tray.positions.length; i += 3)
        if ((tray.positions[i + 2] ?? 1) < 0.01) low.push(tray.positions[i + axis] ?? 0);
      return (Math.min(...low) + Math.max(...low)) / 2;
    });
    const under = solidOf(k, tray).translate([-(xs[0] ?? 0), -(xs[1] ?? 0), 0]);
    for (const up of [0.05, 10, 40])
      assert.ok(
        under.intersect(solidOf(k, pot).translate([0, 0, d.floor + up])).volume() < 0.5,
        `${name}, ${up} mm up`,
      );
  }
});

test("legs go into the saucer", async () => {
  for (const legs of ["straight", "splayed"] as const) {
    const { parts, part, k } = await made(toDesign({ water: "saucer", legs, legCount: 3 }));
    const [saucer, feet] = [part("saucer"), part("legs")];
    assert.equal(feet.size[2].toFixed(1), "65.4");
    const thick = k.Manifold.cylinder(8, 200).subtract(saucer.trimByPlane([0, 0, -1], -8));
    assert.ok(thick.volume() > 3 * 5 * 7 * 7, "no sockets");
    // In print, a peg with 0.4 mm of play fell out: now only its ridges are pressed.
    const placed = (name: PartName) =>
      solidOf(k, fitted(parts.find((p) => p.name === name) ?? assert.fail(name)));
    const pressed = (aside: number) =>
      placed("saucer")
        .intersect(placed("legs").translate([aside, 0, 0]))
        .volume() / 3;
    assert.ok(pressed(0) > 0.3 && pressed(0) < 4, `pressed by ${pressed(0)} mm³`);
    assert.ok(pressed(0.3) > pressed(0) + 2, "it wobbles");
  }
});

test("an open pot has an inner pot that goes in, and is closed behind a text", async () => {
  const d = styled("Net Profit");
  const { part } = await made(d);
  const [pot, inner] = [part("pot"), part("inner")];
  for (const up of [0.05, 30])
    assert.ok(pot.intersect(inner.translate([0, 0, d.floor + up])).volume() < 0.5);
  const text = { ...d.text, what: "Fern", up: 0.5, size: 20 };
  const marked = await made({ ...d, text });
  assert.ok(marked.part("pot").volume() > pot.volume() + 1000);
  assert.equal(marked.part("pot").decompose().length, 1);
});

test("glass tubes go in, and too many are refused", async () => {
  const d = toDesign({ water: "tubes", tubes: 4, tubeWidth: 20 });
  const { part } = await made(d);
  const tube = Math.PI * 10 ** 2 * (120 - d.floor);
  const full = await made(toDesign({ solid: true }));
  assert.ok(full.part("pot").volume() - part("pot").volume() > 4 * tube);
  const { problems } = build(await freshKernel(), { ...d, tubes: 12 }, 3);
  assert.deepEqual(problems, ["The tubes do not fit into this pot."]);
});

test("grooves stay on the pot, as many as there is room for", () => {
  assert.deepEqual(grooves(toDesign({ bands: 3, bandGap: 10, bandsUp: 1 })), [96, 106, 116]);
  assert.equal(grooves(toDesign({ bands: 30, bandGap: 50 })).length, 3);
});

test("little feet belong to the lowest part, stay out of the hollow and leave the pot its way", async () => {
  for (const water of ["none", "saucer", "wrap", "tray", "moat"] as const) {
    const bare = toDesign({ ...styled("Free Hugs"), water, legs: "none" });
    const { part: without } = await made(bare);
    const { part, parts } = await made({ ...bare, legs: "feet" });
    const lowest =
      water === "none" || water === "moat" ? "pot" : water === "tray" ? "tray" : "saucer";
    for (const { name } of parts) {
      const more = part(name).volume() - without(name).volume();
      if (name === lowest) assert.ok(more > 3000, `${water}: ${name} has feet`);
      else assert.ok(Math.abs(more) < 1, `${water}: ${name} has none`);
      assert.equal(part(name).decompose().length, 1, `${water}: ${name}`);
    }
  }
  const inside = async (legs: Design["legs"]) => {
    const d = toDesign({ ...styled("Free Hugs"), water: "none", legs });
    const { part, k } = await made(d);
    const pot = part("pot");
    const { min, max } = pot.boundingBox();
    // Just above the floor, where the feet go into the wall. The back is as it is without them.
    const r = 0.39 * d.diameter;
    const middle = (max[1] ?? 0) - outer(d);
    const at = [((min[0] ?? 0) + (max[0] ?? 0)) / 2, middle, 4] as [number, number, number];
    return pot.intersect(k.Manifold.cylinder(20, r, r, 64).translate(at)).volume();
  };
  const outer = (d: Design) => Math.max(...[0.4, 0.5, 0.6].map((v) => surface(d).outer(0.5, v)));
  const [bare, feet] = [await inside("none"), await inside("feet")];
  assert.ok(Math.abs(bare - feet) < 5, `${bare.toFixed(1)}, ${feet.toFixed(1)}`);
});

test("on a long box a pattern is as wide in front as on the sides", () => {
  const d = toDesign({ ...styled("Loaf"), twist: 30 });
  const s = surface(d);
  const point = (a: number) => {
    const w = 2 * Math.PI * s.turned(a, 0.5);
    return [s.base(a, 0.5) * Math.sin(w), s.base(a, 0.5) * Math.cos(w)] as const;
  };
  const wide = Array.from({ length: 40 }, (_, i) => {
    const [p, q] = [point(i / 40), point((i + 1) / 40)];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  assert.ok(Math.min(...wide) > 0.8 * Math.max(...wide), "only corners are cut off");
  for (const a of [0, 0.1, 0.33, 0.77])
    assert.ok(Math.abs(s.back(s.turned(a, 0.5), 0.5) - a) < 1e-6, "back is the way back");
});

test("a saucer takes a box of any length", async () => {
  for (const sharp of [0.05, 0.15, 0.25, 0.35, 0.6, 1])
    for (const depth of [0, 4]) {
      const d = toDesign({ ...styled("Window Box"), water: "saucer", sharp, depth });
      const { part } = await made(d);
      const pot = part("pot").translate([0, 0, d.floor]);
      const both = pot.intersect(part("saucer")).volume();
      assert.ok(both < 1, `${sharp}, ${depth}: they share ${both.toFixed(1)} mm³`);
    }
});
