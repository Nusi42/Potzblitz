// The ways to look at the parts: each shows what its name says.
import assert from "node:assert/strict";
import { test } from "node:test";
import { arranged, forView, isPotAlone } from "../app/arranged.ts";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { freshKernel } from "../engine/testing.ts";

const BED = { bedWidth: 256, bedDepth: 256 };
const filaments = [
  { name: "", colour: "#c4694a" },
  { name: "", colour: "#f4efe6" },
];
const KINDS: Record<string, object> = {
  "the pot alone": {},
  "a pot in two filaments": { wears: { rim: 1 } },
  "a saucer": { water: "saucer" },
  "a tray around it": { water: "wrap", wears: { rim: 1 } },
  "a hidden tray, on legs": { water: "tray", legs: "splayed" },
  "an insert and a dipstick": { water: "cup" },
  "a saucer on the wall": { use: "wall", water: "saucer" },
  "pots that join": { around: 2, water: "tray", aroundWater: "saucer" },
  "an inner pot": { open: "slots" },
};
/** From where to where some solids go. */
const reach = (solids: readonly { positions: Float32Array }[]) => {
  const ends = [0, 1, 2].map(() => [Infinity, -Infinity] as [number, number]);
  for (const { positions } of solids)
    positions.forEach((v, i) => {
      const end = ends[i % 3];
      if (end) [end[0], end[1]] = [Math.min(end[0], v), Math.max(end[1], v)];
    });
  return ends;
};
const size = (solids: Parameters<typeof reach>[0]) =>
  reach(solids).map(([low, high]) => high - low);

for (const [name, kind] of Object.entries(KINDS))
  test(`the views of ${name} show what they say`, async () => {
    const d = toDesign({ diameter: 110, height: 110, water: "none", filaments, ...kind });
    const parts = build(await freshKernel(), d, 3).parts.map((part) => forView(part, d));
    const [together, pot, beds] = (["together", "pot", "parts"] as const).map(
      (view) => arranged(parts, view, BED, d).solids,
    );
    // The sizes beside the pot on the print bed are of all its filaments.
    const { solids, first } = arranged(parts, "parts", BED, d);
    assert.deepEqual(
      size(solids.slice(0, first)).map(Math.round),
      (parts[0]?.size ?? []).map(Math.round),
    );
    assert.ok(together && pot && beds);
    for (const solids of [together, pot, beds])
      assert.ok(Math.abs(reach(solids)[2]?.[0] ?? 1) < 0.01, "it stands on the ground");
    const [whole, alone, laid] = [size(together), size(pot), size(beds)];
    assert.equal(together.length, parts.length);
    assert.equal(pot.length === parts.length, isPotAlone(parts));
    if (isPotAlone(parts)) return;
    // Put together they take less room than side by side.
    assert.ok((whole[0] ?? 0) * (whole[1] ?? 0) < (laid[0] ?? 0) * (laid[1] ?? 0));
    for (const k of [0, 1, 2]) assert.ok((whole[k] ?? 0) > (alone[k] ?? 0) - 0.01);
  });
