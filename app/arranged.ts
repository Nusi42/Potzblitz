// The ways to look at the parts: put together, as they lie on the print bed, or the pot alone.
import type { Part, PartName } from "../engine/build.ts";
import type { Design } from "../engine/design.ts";
import { plain, TERRACOTTA, worn } from "../engine/filaments.ts";
import { laidOut, onBeds } from "../engine/files.ts";
import { LAYER, laidFor, SHELL } from "../engine/takes.ts";
import { bedsOf, stand } from "../kit/print/plates.ts";
import { PURGED } from "../kit/print/estimate.ts";
import { byLayer, layerColours, type Laid } from "../kit/print/spool.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { moved, rounded, type Ready } from "../kit/view/ready.ts";
import type { Shown } from "../kit/view/solids.ts";
import type { BedOfDesign } from "../kit/work/bed.ts";

export const VIEWS = ["together", "pot", "parts"] as const;
export type View = (typeof VIEWS)[number];

/** A part with what the view needs of it; its corners are split, so it is not for a file. */
export type Seen = Omit<Part, "fits"> &
  Ready & {
    fits: readonly [number, number, number] | Ready;
    /** What each layer of it takes, in mm³, and in which it begins. */
    laid: Laid;
    from: number;
  };

// A pattern has so many edges that they would hide it.
const ready = (solid: Triangles): Ready => ({ ...rounded(solid), edges: new Float32Array() });
const lowest = ({ positions }: Triangles) =>
  positions.reduce((low, v, i) => (i % 3 === 2 && v < low ? v : low), Infinity);
/** Takes a while: for the worker. */
export const forView = (part: Part, d: Design): Seen => ({
  ...part,
  ...ready(part),
  laid: byLayer(part, laidFor(part, d), {
    layer: LAYER,
    shell: SHELL,
    vase: d.solid && part.name === "pot",
  }),
  from: Math.round(lowest(part) / LAYER),
  fits: "positions" in part.fits ? ready(part.fits) : part.fits,
});

/** Where the layers of a part went that is not put in the way it was printed. */
const GREW: { [name in PartName]?: Shown["grew"] } = { cup: [0, 0, -1], dipstick: [0, -1, 0] };
const shownAs = (
  paint: Pick<Shown, "colour" | "finish">,
  { positions, triangles, ups, edges }: Ready,
): Shown => ({
  positions,
  triangles,
  ups,
  edges,
  ...paint,
});
const by = ([x, y, z]: readonly [number, number, number]) => [
  ...[1, 0, 0, 0],
  ...[0, 1, 0, 0],
  ...[0, 0, 1, 0],
  ...[x, y, z, 1],
];

/** Whether nothing else is printed than the pot, in however many filaments. */
export const isPotAlone = (parts: readonly Pick<Part, "inPot">[]): boolean =>
  parts.every((p, i) => i === 0 || p.inPot);
/** All of it moved up or down until it stands on the ground, and how far. */
const grounded = (solids: readonly Shown[]): { solids: Shown[]; raised: number } => {
  const raised = -Math.min(...solids.map((solid) => lowest(solid)));
  return {
    solids: solids.map((solid) => ({ ...solid, ...moved<Ready>(solid, by([0, 0, raised])) })),
    raised,
  };
};

/**
 * The parts in their own order, and the print beds they lie on, if any. The `first` so many solids
 * are the pot, in its filaments. Put together it is `raised` by so many mm, to stand on the ground.
 */
export function arranged(
  parts: readonly Seen[],
  view: View,
  bed: BedOfDesign,
  design: Pick<Design, "filaments" | "wears">,
): { solids: Shown[]; beds: ReturnType<typeof bedsOf>; first: number; raised: number } {
  const { all, of } = worn(parts, design);
  const layout = laidOut(parts, bed, design);
  const spooled = layerColours(
    parts.map((part, i) => ({ ...part, filament: of[i] ?? 0 })),
    onBeds(parts, layout),
    all,
    PURGED,
  );
  const colourOf = (part: Seen): Pick<Shown, "colour" | "finish"> => {
    const i = parts.indexOf(part);
    const { colour, finish } = all[of[i] ?? 0] ?? plain(TERRACOTTA);
    return { colour: spooled[i] ?? colour, finish };
  };
  const next = parts.findIndex((p, i) => i > 0 && !p.inPot);
  const first = next > 0 ? next : parts.length;
  if (view === "together") {
    const solids = parts.map((part) => {
      if (!("positions" in part.fits))
        return shownAs(colourOf(part), moved<Ready>(part, by(part.fits)));
      const grew = GREW[part.name];
      return { ...shownAs(colourOf(part), part.fits), ...(grew ? { grew } : {}) };
    });
    return { ...grounded(solids), beds: [], first };
  }
  if (view === "parts") {
    const { groups, layout: placed } = layout;
    const beds = bedsOf(placed);
    const solids = groups.flatMap((group, thing) => {
      const item = placed.items.find((i) => i.thing === thing);
      const on = beds[item?.plate ?? 0];
      if (!item || !on) return [];
      const place = stand(item, on);
      return group.map((part) => shownAs(colourOf(part), moved<Ready>(part, place)));
    });
    return { solids, beds, first, raised: 0 };
  }
  const pot = parts.slice(0, first);
  return { solids: pot.map((part) => shownAs(colourOf(part), part)), beds: [], first, raised: 0 };
}
