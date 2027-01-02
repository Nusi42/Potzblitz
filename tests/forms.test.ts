// Pots that are open at their side or bent to arms, arches around another pot, and the
// piece of wood that a pot stands in.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { armOf, armsOf } from "../engine/arms.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { SECTIONS, toDesign } from "../engine/design.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

let k = await freshKernel();
// Its memory is only given back with all of it.
beforeEach(async () => {
  k = await freshKernel();
});
const round = { outline: Array.from({ length: 9 }, () => 1), height: 120, diameter: 100 };
const made = (more: object) => {
  const built = build(k, toDesign({ ...round, ...more }), 2);
  assert.deepEqual(built.problems, []);
  const all = built.parts.map((p) => ({ name: p.name, solid: solidOf(k, fitted(p)) }));
  const named = (name: string) => all.find((p) => p.name === name)?.solid ?? assert.fail(name);
  return { ...built, all, named };
};
type Solid = ReturnType<typeof solidOf>;
/** How much of a small ball around a place is full. */
const at = (m: Solid, x: number, y: number, z: number, r = 0.4) => {
  const ball = k.Manifold.sphere(r, 16).translate([x, y, z]);
  return m.intersect(ball).volume() / ball.volume();
};
/** How thick it is from a place on, along a line that is so thin that it meets one wall. */
const through = (m: Solid, from: [number, number, number], turn: [number, number, number]) =>
  m.intersect(k.Manifold.cube([0.1, 0.1, 40], true).rotate(turn).translate(from)).volume() / 0.01;

test("a pot that is open at its side has a roof, and holds water up to the opening", () => {
  const { named, holds, window } = made({ form: "side", windowLow: 0.4, windowHigh: 0.4 });
  const pot = named("pot");
  assert.ok(window);
  assert.deepEqual([window.low, window.high].map(Math.round), [48, 96]);
  assert.ok(at(pot, 0, 0, 118.5) > 0.99, "closed at the top");
  const front = (z: number) => pot.intersect(k.Manifold.cube([4, 30, 4]).translate([-2, -60, z]));
  assert.ok(front(70).volume() < 0.01, "open in front");
  assert.ok(front(40).volume() > 25, `closed below: ${front(40).volume()}`);
  // The back is whole.
  assert.ok(pot.intersect(k.Manifold.cube([4, 30, 60]).translate([-2, 30, 40])).volume() > 400);
  assert.ok(Math.abs(holds - (Math.PI * 48 ** 2 * (48 - 2.4)) / 1000) < 8, String(holds));
});

test("the inside under a roof is never less steep than what prints without supports", () => {
  const pot = made({ form: "side" }).named("pot");
  const { triVerts, vertProperties, numProp } = pot.getMesh();
  let wide = 0;
  for (let i = 0; i < triVerts.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => {
      const v = (triVerts[i + n] ?? 0) * numProp;
      return [...vertProperties.subarray(v, v + 3)] as [number, number, number];
    });
    if (!a || !b || !c) continue;
    const [u, v] = [b, c].map((q) => q.map((x, n) => x - (a[n] ?? 0)));
    const [ux = 0, uy = 0, uz = 0] = u ?? [];
    const [vx = 0, vy = 0, vz = 0] = v ?? [];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    // In front is the opening, whose top is an arch.
    if (Math.max(a[1], b[1], c[1]) < 1) continue;
    const down = -(n[2] ?? 0) / (Math.hypot(...n) || 1);
    // More than 62° from upright, above the foot: only in the middle of the roof.
    if (down > Math.sin((62 * Math.PI) / 180) && a[2] > 10)
      wide = Math.max(wide, Math.hypot(a[0], a[1]));
  }
  assert.ok(wide < 4, `flat up to ${wide.toFixed(1)} mm from the middle`);
});

test("an opening in the wall never cuts the floor or a tray, and where it cannot be that is said", () => {
  for (const more of [
    { height: 30, floor: 10 },
    { height: 30, wall: 8 },
    { height: 50, diameter: 120, water: "tray" },
  ]) {
    const all = toDesign({ ...round, form: "side", ...more });
    const { problems, window } = build(k, all, 3);
    assert.ok(problems.includes("There is no room for openings."), JSON.stringify(more));
    assert.equal(window, undefined);
  }
});

test("what its form rules out is left out, and kept for another form", () => {
  const more = { use: "hang", water: "cup", open: "slots", around: 3 };
  assert.deepEqual(made({ ...more, form: "side" }).all.length, 1);
  assert.deepEqual(made({ ...more, form: "arms", diameter: 50 }).all.length, 1);
  const d = toDesign({ ...round, ...more, form: "side" });
  assert.deepEqual([d.use, d.water, d.open, d.around], ["hang", "cup", "slots", 3]);
});

test("two arms are one pot with a floor, as high as they are said to be", () => {
  const d = toDesign({ ...round, form: "arms", height: 180, diameter: 50, armLow: 0.6 });
  const { named, parts, holds } = made(d);
  const pot = named("pot");
  assert.ok(Math.abs((parts[0]?.size[2] ?? 0) - 180) < 0.2);
  const { bend, high, ground } = armsOf(d);
  assert.ok(Math.abs((high[1] ?? 0) - 108) < 0.01);
  // The ends of both are open, one by itself and one after the other.
  const [low, top] = [ground, pot.boundingBox().max[2]];
  for (const [x, up] of [
    [bend, top - 1],
    [-bend, low + 107],
  ] as const) {
    assert.ok(at(pot, x, 0, up) < 0.01, "open");
    assert.ok(at(pot, x + 24, 0, up) > 0.99, "a wall around it");
  }
  // Water goes from one to the other, and the floor below it is as thick as it is set.
  assert.ok(at(pot, 0, 0, -bend) < 0.01);
  const floor = through(pot, [0, 0, low + 10], [0, 0, 0]);
  assert.ok(Math.abs(floor - 2.4) < 0.05, `floor ${floor}`);
  // The walls are as thick in the bend as above it.
  for (const turn of [40, 60, 80]) {
    const w = (turn * Math.PI) / 180;
    const full = (r: number) =>
      at(pot, (bend + r) * Math.sin(w), 0, -(bend + r) * Math.cos(w), 0.3);
    assert.deepEqual([22.4, 23.5, 24.5, 25.5].map(full).map(Math.round), [0, 1, 1, 0], `${turn}°`);
  }
  assert.ok(holds > 250 && holds < 450, String(holds));
});

test("no water gets out below the lower rim, whatever the outline, as fine as it is exported", () => {
  const d = toDesign({ form: "arms", diameter: 60, height: 130 });
  const pot = solidOf(k, fitted(build(k, d, 0.9).parts[0] ?? assert.fail()));
  const low = pot.boundingBox().min[2];
  // One ring around the water at each height, and the water is in one piece.
  for (const up of [3, 5, 8]) {
    const rings = pot.slice(low + up).toPolygons();
    assert.equal(rings.length, 2, `${rings.length} rings ${up} mm up`);
  }
  assert.equal(pot.genus(), 1);
});

test("two arms of any section stand on a flat place, and are as high as they are said to be", () => {
  for (const section of SECTIONS) {
    const d = toDesign({ ...round, form: "arms", height: 160, diameter: 60, section, sides: 5 });
    const pot = solidOf(k, fitted(build(k, d, 2.5).parts[0] ?? assert.fail()));
    const { min, max } = pot.boundingBox();
    assert.ok(Math.abs(max[2] - min[2] - 160) < 0.3, `${section}: ${max[2] - min[2]} mm high`);
    const area = pot.slice(min[2] + 0.2).area();
    assert.ok(area > 350, `${section}: ${area.toFixed(0)} mm²`);
  }
});

test("more arms are one pot, each as high as it is said to be, and as far from the next", () => {
  for (const armCount of [3, 5, 6]) {
    const d = toDesign({ ...round, form: "arms", armCount, height: 180, diameter: 40, armGap: 12 });
    const { bend, flat, high, ground } = armsOf(d);
    const pot = made(d).named("pot");
    assert.equal(high.length, armCount);
    assert.ok(Math.abs(2 * (bend + flat) * Math.sin(Math.PI / armCount) - 52) < 0.01);
    for (const [i, up] of high.entries()) {
      const turn = (2 * Math.PI * i) / armCount;
      const [x, y] = [Math.cos(turn) * (bend + flat), Math.sin(turn) * (bend + flat)];
      const wall = [Math.cos(turn) * 19, Math.sin(turn) * 19] as const;
      assert.ok(at(pot, x, y, ground + up - 1) < 0.01, `arm ${i + 1} is open`);
      assert.ok(at(pot, x + wall[0], y + wall[1], ground + up - 1) > 0.99, `its wall`);
      assert.ok(at(pot, x + wall[0], y + wall[1], ground + up + 1) < 0.01, `its end`);
    }
    // They meet in the middle, above the floor.
    assert.ok(at(pot, 0, 0, -bend) < 0.01);
  }
});

test("the colours and the text of several arms do not reach into the hollow of another", () => {
  const filaments = ["#c4694a", "#f4efe6"].map((colour) => ({ colour }));
  const { all } = made({
    ...{ form: "arms", armCount: 4, height: 150, diameter: 44, texture: "ribs", filaments },
    text: { what: "Fern", look: "inlay", size: 12 },
    wears: { rim: 1, pattern: 1 },
  });
  assert.deepEqual(
    all.map((p) => p.name),
    ["pot", "pattern", "rim", "text"],
  );
  for (const { name, solid } of all) assert.ok(at(solid, 0, 0, -33) < 0.01, name);
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1))
      assert.ok(a.solid.intersect(b.solid).volume() < 8, `${a.name} and ${b.name}`);
});

test("a picture and the colours of a pot are bent with its arm", () => {
  const filaments = ["#c4694a", "#f4efe6"].map((colour) => ({ colour }));
  const { all } = made({
    ...{ form: "arms", height: 180, diameter: 50, texture: "ribs", filaments },
    text: { what: "Fern", look: "inlay", size: 12 },
    wears: { rim: 1, pattern: 1 },
  });
  assert.deepEqual(
    all.map((p) => p.name),
    ["pot", "pattern", "rim", "text"],
  );
  const text = all.at(-1)?.solid.boundingBox();
  // On the higher arm, which is on the right.
  assert.ok(text && text.min[0] > 0 && text.max[1] < 0);
});

test("an arm that would end in the bend is as high as it has to be", () => {
  const d = toDesign({ ...round, form: "arms", height: 40, diameter: 80, armLow: 0.3 });
  const { high } = armsOf(d);
  assert.ok(high[0] > 40 && high[1] === high[0]);
  assert.ok(armOf(d).height > 0);
  made(d);
});

test("arches show the pot inside, which holds the water and rises above the rim", () => {
  const more = { open: "arches", arches: 2, archDeep: 0.6, archWide: 0.4 };
  const { named, window } = made({ ...more, innerUp: 20 });
  const [pot, inner] = [named("pot"), named("inner")];
  assert.equal(Math.round(window?.low ?? 0), 48);
  assert.ok(at(pot, 0, -49, 100) < 0.01, "open in front up to the rim");
  assert.ok(at(pot, 0, -49, 40) > 0.99, "closed below");
  assert.ok(at(pot, 49, 0, 100) > 0.99, "closed between them");
  assert.ok(Math.abs(inner.boundingBox().max[2] - 140) < 0.01);
  // It goes in from above and has no hole.
  for (const up of [0, 10, 60]) assert.ok(inner.translate([0, 0, up]).intersect(pot).volume() < 1);
  assert.equal(inner.genus(), 0);
  // With a saucer the water has to get out of both.
  assert.ok(
    made({ ...more, water: "saucer" })
      .named("inner")
      .genus() > 0,
  );
  // And the pot inside ends below the rim, as before there was a choice.
  assert.ok(Math.abs(made(more).named("inner").boundingBox().max[2] - 117) < 0.01);
});

test("an inner pot that rises holds more, and as much as before where it does not", () => {
  const holds = (innerUp: number) => made({ open: "slots", innerUp }).holds;
  assert.ok(holds(100) > 1.5 * holds(-3), `${holds(100)} ${holds(-3)}`);
  const exact = (Math.PI * (48 - 0.4 - 1.6) ** 2 * (220 - 2.4 - 2)) / 1000;
  assert.ok(Math.abs(holds(100) / exact - 1) < 0.03, `${holds(100)} ${exact}`);
});

test("only a pot that stands has arches, and the others say so", () => {
  const { parts, problems } = build(k, toDesign({ ...round, open: "arches", use: "hang" }), 3);
  assert.deepEqual(problems, ["Only a pot that stands can have arches."]);
  assert.equal(parts.length, 1);
});

test("a piece of wood carries what stands in it, and lets it out upwards", () => {
  for (const water of ["none", "saucer", "moat", "tray"]) {
    const { all, named } = made({
      ...{ outline: [0.7, 0.74, 0.78, 0.82, 0.86, 0.9, 0.94, 0.97, 1], water },
      ...{ legs: "stump", legHeight: 40, stumpUp: 0.5, texture: "facets", count: 8, rows: 4 },
    });
    const wood = named("legs");
    const rest = k.Manifold.union(all.filter((p) => p.name !== "legs").map((p) => p.solid));
    const low = rest.boundingBox().min[2];
    assert.ok(Math.abs(low - wood.boundingBox().min[2] - 40) < 0.01, water);
    for (const up of [0, 1, 5, 20, 60])
      assert.ok(wood.intersect(rest.translate([0, 0, up])).volume() < 0.5, `${water} ${up}`);
    // Half a mm down it lies on the ledge, all around.
    const lies = wood.intersect(rest.translate([0, 0, -0.5]));
    assert.ok(lies.volume() > 300, `${water}: ${lies.volume()}`);
    const { min, max } = lies.boundingBox();
    assert.ok(min[0] < -25 && max[0] > 25 && min[1] < -25 && max[1] > 25, water);
  }
});

test("the foot of a pot that gets wide at once lies on the ledge of the wood, too", () => {
  for (const name of ["Blackberry", "Rock Bottom", "Lotus", "Sea Urchin", "Stumped"]) {
    const found = CATALOGUE.find((c) => c.name === name)?.design;
    const { parts } = build(k, toDesign({ ...found, water: "none", legs: "stump" }), 3);
    const [pot, wood] = parts.map((p) => solidOf(k, fitted(p)));
    assert.ok(pot && wood);
    const low = pot.boundingBox().min[2];
    // Just above the floor of the pot and just below the top of the ledge.
    const both = pot.slice(low + 0.02).intersect(wood.slice(low - 0.02));
    assert.ok(both.area() > 400, `${name}: ${both.area().toFixed(0)} mm²`);
  }
});
