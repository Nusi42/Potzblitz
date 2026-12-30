// The ways to look at the parts: put together, side by side, or the pot alone.
import type { Part } from "../engine/build.ts";
import { OWN } from "../engine/files.ts";
import type { Shown } from "../kit/view/solids.ts";

export const VIEWS = ["together", "parts", "pot"] as const;
export type View = (typeof VIEWS)[number];

/** Between two parts, in mm. */
const GAP = 12;
const colourOf = (part: Part) => (part.inPot ? (part.colour ?? OWN) : undefined);

function inARow(parts: readonly Part[]): Shown[] {
  let [left, right] = [0, 0];
  return parts.map((part) => {
    if (!part.inPot) {
      right = left + part.size[0] / 2;
      left += part.size[0] + GAP;
    }
    const { positions, triangles } = part;
    return { positions, triangles, right, colour: colourOf(part) };
  });
}

function together(part: Part): Shown {
  const more = { right: 0, colour: colourOf(part) };
  if ("positions" in part.fits) return { ...part.fits, ...more };
  const by = part.fits;
  const positions = part.positions.map((v, i) => v + (by[i % 3] ?? 0));
  return { positions, triangles: part.triangles, ...more };
}

export function arranged(parts: readonly Part[], view: View): Shown[] {
  if (view === "together") return parts.map(together);
  const next = parts.findIndex((p, i) => i > 0 && !p.inPot);
  return inARow(view === "pot" && next > 0 ? parts.slice(0, next) : parts);
}
