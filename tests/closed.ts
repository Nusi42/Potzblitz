// Builds every design with every watering, in files of an even share of them, because node
// runs files side by side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import type { Design } from "../engine/design.ts";
import { coloured } from "../app/wear.ts";
import { fitted, freshKernel, solidOf } from "../engine/testing.ts";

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
      "A pot is too small for a tray.",
      "The pots around it are too small for a reservoir.",
    ];
    for (const { name, design } of CATALOGUE.filter((_, i) => i % SHARES === share)) {
      const k = await freshKernel();
      for (const over of [
        { water: "none", use: "wall" },
        { water: "saucer", use: "hang" },
        { water: "cup", overflow: true },
        { water: "cord" },
        { water: "tray", bands: 3 },
        { water: "wrap", open: "diamonds", legs: "splayed" },
        { water: "tubes", tubes: 1 },
        { water: "moat", legs: "straight" },
        {
          ...{ water: "moat", open: "honeycomb", openNarrow: 0.6, openSkin: 0.6, wall: 3 },
          use: share % 2 ? "stand" : "wall",
        },
      ] satisfies Partial<Design>[]) {
        const { parts, problems: found } = build(k, { ...design, ...over }, 3);
        for (const p of found) assert.ok(problems.includes(p), p);
        for (const part of parts) {
          const solid = solidOf(k, part);
          const what = `${name}, ${over.water}: ${part.name}`;
          assert.equal(solid.status(), "NoError", what);
          // What has a colour of its own may be a dot, and leave the rest in pieces.
          assert.ok(solid.volume() > (part.inPot ? 0.5 : 100), what);
          if (part.inPot || coloured(design)) continue;
          const pieces = part.name === "legs" ? design.legCount : 1;
          assert.equal(solid.decompose().length, pieces, `${what} is in pieces`);
        }
        const placed = parts.map((p) => ({ part: p.name, solid: solidOf(k, fitted(p)) }));
        for (const [i, a] of placed.entries())
          for (const b of placed.slice(i + 1)) {
            const both = a.solid.intersect(b.solid).volume();
            const what = `${name}, ${over.water}: ${a.part} and ${b.part}`;
            // The ridges on the pegs of legs are pressed in.
            const most = b.part === "legs" ? 0.6 * design.legCount : 1;
            assert.ok(both < most, `${what} share ${both.toFixed(1)} mm³`);
          }
      }
    }
  });
}
