// The ways to look at the parts: put together, as they lie on the print bed, or the pot alone.
import type { Part } from "../engine/build.ts";
import { onBed, OWN } from "../engine/files.ts";
import type { Shown } from "../kit/view/solids.ts";

export const VIEWS = ["together", "parts", "pot"] as const;
export type View = (typeof VIEWS)[number];

const NO_EDGES = new Float32Array();
const look = (part: Part) => ({
  colour: part.inPot ? (part.colour ?? OWN) : "--part",
  // A pattern has so many edges that they would hide it.
  edges: NO_EDGES,
});
const moved = (part: Part, by: readonly number[]): Shown => ({
  positions: part.positions.map((v, i) => v + (by[i % 3] ?? 0)),
  triangles: part.triangles,
  ...look(part),
});

export function arranged(parts: readonly Part[], view: View, bedWidth: number): Shown[] {
  if (view === "together")
    return parts.map((part) =>
      "positions" in part.fits ? { ...part.fits, ...look(part) } : moved(part, part.fits),
    );
  if (view === "parts") {
    const places = onBed(parts, bedWidth);
    return parts.map((part, i) => moved(part, places[i] ?? []));
  }
  const next = parts.findIndex((p, i) => i > 0 && !p.inPot);
  return parts.slice(0, next > 0 ? next : undefined).map((part) => moved(part, []));
}
