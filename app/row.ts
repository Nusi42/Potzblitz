// The parts as they are shown: side by side, with what lies in them.
import type { Part } from "../engine/build.ts";
import { OWN } from "../engine/files.ts";
import type { Shown } from "../kit/view/solids.ts";

/** Between two parts, in mm. */
const GAP = 12;

export function inARow(parts: readonly Part[]): Shown[] {
  let [left, right] = [0, 0];
  return parts.map((part) => {
    if (!part.inPot) {
      right = left + part.size[0] / 2;
      left += part.size[0] + GAP;
    }
    const { positions, triangles } = part;
    return { positions, triangles, right, colour: part.inPot ? (part.colour ?? OWN) : undefined };
  });
}
