// The page shows a number only where the pattern uses it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FACES, TEXTURES, toDesign, type Design } from "../engine/design.ts";
import { standsOut, surface } from "../engine/surface.ts";
import { CHANCE, ROUND, UPRIGHT } from "../engine/textures.ts";

const places = Array.from({ length: 60 }, (_, i) =>
  Array.from({ length: 60 }, (_, j) => [(i + 0.31) / 60, (j + 0.27) / 60] as const),
).flat();
const wall = (d: Design) => {
  const s = surface(d);
  return places.map(([a, v]) => s.outer(a, v).toFixed(5)).join();
};

test("each pattern uses the numbers that are shown for it, and no others", () => {
  for (const texture of TEXTURES) {
    if (texture === "none" || texture === "drawn" || FACES.includes(texture)) continue;
    const usual = { texture, count: 9, rows: 7, seed: 1 };
    const before = wall(toDesign(usual));
    const uses = (part: Partial<Design>) => wall(toDesign({ ...usual, ...part })) !== before;
    assert.equal(uses({ count: 12 }), !ROUND.includes(texture), `${texture}: around`);
    assert.equal(uses({ rows: 10 }), !UPRIGHT.includes(texture), `${texture}: upwards`);
    assert.equal(uses({ seed: 2 }), CHANCE.includes(texture), `${texture}: variant`);
  }
});

test("a flush pattern stands out nowhere, but the one around it may", () => {
  const flush = toDesign({
    ...{ texture: "ribs", depth: 3, inlaid: true, solid: false },
    wears: { ...toDesign({}).wears, pattern: 1 },
  });
  assert.equal(standsOut({ ...flush, inlaid: false }), 3);
  assert.equal(standsOut(flush), 0);
  assert.equal(standsOut({ ...flush, rest: "rings" }), 0, "there is no rest");
  assert.equal(standsOut({ ...flush, rest: "rings", plain: 0.4 }), 3);
  const s = surface(flush);
  for (const [a, v] of places) assert.ok(s.outer(a, v) < s.base(a, v) + 0.01);
});
