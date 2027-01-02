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
