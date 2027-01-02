// What is cut into a lamp whose inside follows its pattern never goes through its thin wall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { DEFAULTS, evenly, type Design } from "../engine/design.ts";
import { lamps } from "../engine/lamps.ts";
import { freshKernel } from "../engine/testing.ts";
import { plainPot } from "../engine/uses.ts";

const made = async (design: Design) => {
  const k = await freshKernel();
  const { parts, problems } = build(k, design, 2);
  assert.deepEqual(problems, []);
  const [part] = parts;
  assert.ok(part);
  const solid = solidOf(k, part);
  return { holes: solid.genus(), pieces: solid.decompose().length, volume: solid.volume() };
};
const text = { ...DEFAULTS.text, what: "HALLO", look: "engraved" } as const;
const all = lamps().filter(({ design }) => evenly(design));
const SHARES = 4;

test("there are such lamps", () => {
  assert.ok(all.length > 60);
});
for (let share = 0; share < SHARES; share++)
  test(`a text and grooves leave the wall whole (${share + 1} of ${SHARES})`, async () => {
    for (const { name, design } of all.filter((_, i) => i % SHARES === share)) {
      const one = plainPot(design);
      for (const [before, after] of [
        [one, { ...one, text }],
        [
          { ...one, lightWall: 2 },
          { ...one, lightWall: 2, bands: 4 },
        ],
      ] as const) {
        const [whole, cut] = [await made(before), await made(after)];
        assert.deepEqual([cut.holes, cut.pieces], [whole.holes, whole.pieces], name);
        assert.ok(whole.volume - cut.volume > 5, `${name}: hardly anything is cut`);
      }
    }
  });
test("a raised text does not stand out on the inside", async () => {
  for (const name of ["Duvet", "Golf Ball", "Jellyfish", "Crown"]) {
    const one = plainPot(all.find((l) => l.name === name)?.design ?? assert.fail(name));
    const k = await freshKernel();
    const solid = (design: Design) => {
      const [part] = build(k, design, 2).parts;
      assert.ok(part && !("positions" in part.fits));
      return solidOf(k, part).translate([...part.fits]);
    };
    const [before, after] = [solid(one), solid({ ...one, text: { ...text, look: "raised" } })];
    const added = after.subtract(before);
    assert.ok(added.volume() > 500, name);
    assert.ok(added.intersect(solid({ ...one, solid: true })).volume() < 20, name);
    assert.equal(after.decompose().length, before.decompose().length, name);
  }
});
test("a skin behind openings is whole where the inside follows the pattern", async () => {
  const one = {
    ...{ ...DEFAULTS, light: true, lightWall: 1.6, texture: "ribs", depth: 6, count: 16 },
    ...{ open: "rounds", openCount: 8, openRows: 3 },
  } as const satisfies Design;
  assert.ok(evenly(one));
  const [skinned, whole] = [
    await made({ ...one, openSkin: 1 }),
    await made({ ...one, open: "none" }),
  ];
  assert.deepEqual([skinned.holes, skinned.pieces], [whole.holes, whole.pieces]);
  assert.ok(whole.volume - skinned.volume > 100, "the openings are seen");
});
