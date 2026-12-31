// The ways to look at the parts: put together, as they lie on the print bed, or the pot alone.
import type { Part, PartName } from "../engine/build.ts";
import { onBed, OWN } from "../engine/files.ts";
import { rounded } from "../kit/view/ready.ts";
import type { Shown } from "../kit/view/solids.ts";

export const VIEWS = ["together", "parts", "pot"] as const;
export type View = (typeof VIEWS)[number];

type Rounded = ReturnType<typeof rounded>;
/** A part with what the view needs of it; its corners are split, so it is not for a file. */
export type Seen = Omit<Part, "fits"> &
  Rounded & { fits: readonly [number, number, number] | Rounded };

/** Takes a while: for the worker. */
export const forView = (part: Part): Seen => ({
  ...part,
  ...rounded(part),
  fits: "positions" in part.fits ? rounded(part.fits) : part.fits,
});

/** Where the layers of a part went that is not put in the way it was printed. */
const GREW: { [name in PartName]?: Shown["grew"] } = { cup: [0, 0, -1], dipstick: [0, -1, 0] };
const NO_EDGES = new Float32Array();
const look = (part: Seen) => ({
  colour: part.inPot ? (part.colour ?? OWN) : "--part",
  // A pattern has so many edges that they would hide it.
  edges: NO_EDGES,
});
const moved = (part: Seen, by: readonly number[]): Shown => ({
  positions: part.positions.map((v, i) => v + (by[i % 3] ?? 0)),
  triangles: part.triangles,
  ups: part.ups,
  ...look(part),
});

export function arranged(parts: readonly Seen[], view: View, bedWidth: number): Shown[] {
  if (view === "together")
    return parts.map((part) => {
      if (!("positions" in part.fits)) return moved(part, part.fits);
      const grew = GREW[part.name];
      return { ...part.fits, ...look(part), ...(grew ? { grew } : {}) };
    });
  if (view === "parts") {
    const places = onBed(parts, bedWidth);
    return parts.map((part, i) => moved(part, places[i] ?? []));
  }
  const next = parts.findIndex((p, i) => i > 0 && !p.inPot);
  return parts.slice(0, next > 0 ? next : undefined).map((part) => moved(part, []));
}
