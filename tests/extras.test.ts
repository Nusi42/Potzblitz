// The parts that go together: the hidden tray, the tray around, legs, tubes, inner pots.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build, type PartName } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { SHUT, grooves } from "../engine/extras.ts";
import { freshKernel, solidOf } from "../engine/testing.ts";

const styled = (name: string): Design =>
  CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);
const made = async (d: Design) => {
  const k = await freshKernel();
  const { parts, problems } = build(k, d, 2);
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
    const { part } = await made(d);
    const [pot, tray] = [part("pot"), part("tray")];
    // The pot stands on its plug, 20 mm above the tray's floor.
    const at = (up: number, turn = 0) =>
      tray.intersect(pot.rotate([0, 0, turn]).translate([0, 0, d.floor + 20 + up])).volume();
    for (const up of [0.1, 2, 4, 6, 9]) assert.ok(at(up, -SHUT) < 0.5, `open, ${up} mm up`);
    for (const turn of [-30, -20, -10, 0]) assert.ok(at(0.1, turn) < 0.5, `turned by ${turn}`);
    assert.ok(at(1.5) > 5, "it comes off when shut");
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
    const { part, k } = await made(toDesign({ water: "saucer", legs, legCount: 3 }));
    const [saucer, feet] = [part("saucer"), part("legs")];
    assert.equal(feet.size[2].toFixed(1), "65.4");
    const thick = k.Manifold.cylinder(8, 200).subtract(saucer.trimByPlane([0, 0, -1], -8));
    assert.ok(thick.volume() > 3 * 5 * 7 * 7, "no sockets");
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
