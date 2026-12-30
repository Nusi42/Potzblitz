// Builds every design of a kind with every watering. Each kind has a test file of its own,
// because node runs files side by side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { CATALOGUE, type Kind } from "../engine/catalogue.ts";
import type { Design } from "../engine/design.ts";
import { freshKernel, solidOf } from "../engine/testing.ts";

export const closed = (kind: Kind) =>
  test(`${kind}: every part is one closed solid, however it is watered`, async () => {
    const problems = [
      "The opening is too narrow for an insert.",
      "The foot is too narrow for a reservoir.",
      "The pot is too low for this much water.",
    ];
    for (const { name, design } of CATALOGUE.filter((s) => s.kind === kind)) {
      const k = await freshKernel();
      for (const over of [
        { water: "none", use: "wall" },
        { water: "saucer", use: "hang" },
        { water: "cup", overflow: true },
        { water: "cord" },
      ] satisfies Partial<Design>[]) {
        const { parts, problems: found } = build(k, { ...design, ...over }, 3);
        for (const p of found) assert.ok(problems.includes(p), p);
        for (const part of parts) {
          const solid = solidOf(k, part);
          const what = `${name}, ${over.water}: ${part.name}`;
          assert.equal(solid.status(), "NoError", what);
          assert.ok(solid.volume() > 100, what);
          assert.equal(solid.decompose().length, 1, `${what} is in pieces`);
        }
      }
    }
  });
