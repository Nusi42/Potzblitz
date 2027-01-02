// Builds every design with every watering, in files of an even share of them, because node
// runs files side by side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import type { Design } from "../engine/design.ts";
import { coloured } from "../app/wear.ts";
import { fitted, freshKernel } from "../engine/testing.ts";

export const SHARES = 14;
export function closed(share: number): void {
  void test(`share ${share}: every part is one closed solid that fits the others`, async () => {
    const problems = [
      "The opening is too narrow for an insert.",
      "The foot is too narrow for a reservoir.",
      "The pot is too low for this much water.",
      "An insert does not fit in front of a flat back.",
      "An inner pot does not fit into this one.",
      "The foot is too narrow for a hidden tray.",
      "The pot is too low for a hidden tray.",
      "The foot is too narrow for these legs.",
      "The tubes do not fit into this pot.",
      "There is no room for openings.",
      "There is not enough water for a float.",
      "There is no room for a float.",
      "Only a pot that stands can have arches.",
      "A pot is too small for a tray.",
      "The pots around it are too small for a reservoir.",
    ];
    for (const { name, design } of CATALOGUE.filter((_, i) => i % SHARES === share)) {
      // All of the last ones for each would take too long: half of them for every other design.
      const turn = Math.floor(CATALOGUE.findIndex((s) => s.name === name) / SHARES) % 2;
      const all: Partial<Design>[] = [
        { water: "none", use: "wall" },
        { water: "saucer", use: "hang" },
        { water: "cup", overflow: true },
        { water: "cord", floatOf: "box" },
        { water: "tray", bands: 3 },
        { water: "wrap", open: "diamonds", legs: "splayed" },
        { water: "tubes", tubes: 1 },
        { water: "moat", legs: "straight" },
        {
          ...{ water: "moat", open: "honeycomb", openNarrow: 0.6, openSkin: 0.6, wall: 3 },
          use: share % 2 ? "stand" : "wall",
        },
      ];
      const last: Partial<Design>[] = [
        { form: "side", water: share % 2 ? "saucer" : "moat", legs: "stump" },
        { form: "side", water: share % 2 ? "tray" : "wrap", windowAround: 100 },
        {
          form: "arms",
          armCount: 2 + (share % 3),
          armLow: 0.4,
          bands: 2,
          ...(share % 2 ? {} : { wall: 4, armGap: 60 }),
        },
        { open: "arches", water: share % 2 ? "none" : "cup", innerUp: 15, legs: "stump" },
        { open: "arches", arches: 3, water: share % 2 ? "saucer" : "tray" },
        {
          ...{ water: share % 2 ? "cup" : "cord", cover: true, wrapFlare: 5 },
          ...{ wrapEdge: share % 3 ? "waves" : "zigzag", legs: share % 2 ? "stump" : "splayed" },
        },
        { water: share % 2 ? "wrap" : "none", legs: "stump", legCount: 6, stumpUp: 0.8 },
      ];
      for (const over of [...all, ...last.filter((_, i) => i % 2 === turn)]) {
        // Its memory is only given back with all of it.
        const k = await freshKernel();
        const label = `${name}, ${JSON.stringify(over)}`;
        const { parts, problems: found } = build(k, { ...design, ...over }, 3);
        for (const p of found) assert.ok(problems.includes(p), `${label}: ${p}`);
        for (const part of parts) {
          const solid = solidOf(k, part);
          const what = `${label}: ${part.name}`;
          assert.equal(solid.status(), "NoError", what);
          // What has a colour of its own may be a dot, and leave the rest in pieces.
          assert.ok(solid.volume() > (part.inPot ? 0.5 : 100), what);
          if (part.inPot || coloured(design)) continue;
          const pieces =
            part.name === "legs" && (over.legs ?? design.legs) !== "stump" ? design.legCount : 1;
          assert.equal(solid.decompose().length, pieces, `${what} is in pieces`);
        }
        const placed = parts.map((p) => ({ part: p.name, solid: solidOf(k, fitted(p)) }));
        for (const [i, a] of placed.entries())
          for (const b of placed.slice(i + 1)) {
            const both = a.solid.intersect(b.solid).volume();
            const what = `${label}: ${a.part} and ${b.part}`;
            // The ridges on the pegs of legs are pressed in.
            const most =
              b.part === "legs" && (over.legs ?? design.legs) !== "stump"
                ? 0.6 * design.legCount
                : over.form === "arms"
                  ? 4 * (over.armCount ?? 2)
                  : 1;
            assert.ok(both < most, `${what} share ${both.toFixed(1)} mm³`);
          }
      }
    }
  });
}
