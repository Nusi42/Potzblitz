// A small print that shows which clearance suits a printer: one dovetail as a pot in the
// middle has it, and its slot five times, each with its own clearance written on it.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { FIT_TAG, fitValues, valueTag } from "../kit/print/fittest.ts";
import { trianglesOf } from "../kit/print/kernel.ts";
import type { Part } from "./build.ts";
import { LIMITS, type Design } from "./design.ts";
import { dovetail, GAP, PRESSED, TAIL, WALLED } from "./group.ts";

/** What a printer can make a difference of, in mm. */
const STEP = 0.05;
/** The wall the dovetail stands on; `r` is where a pot would have its outside. */
const PIECE = { r: 10, thick: 6, wide: 14, high: TAIL.high + 8 };

export function fitTest(kernel: Kernel, d: Pick<Design, "aroundPlay">): Part[] {
  const { Manifold } = kernel;
  const { r, thick, wide, high } = PIECE;
  const at = { r, back: r - 1, top: high };
  const part = (called: string, solid: Manifold): Part => {
    const { min, max } = solid.boundingBox();
    const by = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]] as const;
    const mesh = trianglesOf(solid.translate([...by]));
    return {
      ...{ name: "pot", called, inPot: false, fits: [-by[0], -by[1], -by[2]] },
      size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
      ...mesh,
    };
  };
  const tongue = Manifold.cube([wide, thick, high])
    .translate([-wide / 2, -r, 0])
    .add(dovetail(kernel, at, 0, high));

  // The other pot begins a gap further out, and its first layers further still.
  const [near, far] = [r + GAP, r + GAP + TAIL.out + WALLED.behind];
  const half = TAIL.tip + WALLED.beside;
  const block = Manifold.cube([2 * half, far - near, high])
    .translate([-half, -far, 0])
    .subtract(
      Manifold.cube([2 * half, PRESSED.by, PRESSED.high]).translate([-half, -near - PRESSED.by, 0]),
    );
  const [min, max] = LIMITS.aroundPlay;
  return [
    part("dovetail", tongue),
    ...fitValues({ value: d.aroundPlay, min, max, step: STEP }).map((value) => {
      // Beside the slot, and not under the other piece.
      const tag = valueTag(kernel, value, half - 0.5).translate([0, FIT_TAG.deep / 2 - far, 0]);
      return part(
        `clearance ${value}`,
        block.subtract(dovetail(kernel, at, value, high + 1)).add(tag),
      );
    }),
  ];
}
