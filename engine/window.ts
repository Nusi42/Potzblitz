// A pot that is open at its side: a roof closes it at the top, and a round opening in the wall
// is where it is planted.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";
import { standsOut, surface } from "./surface.ts";

/** The roof is so thick where it is flat, and so much of it stays above the opening, in mm. */
const ROOF = 3;
const ABOVE = 8;
/** What stays closed below it, above the water or the floor, in mm. */
const BELOW = 6;
/** Less is no opening, in mm. */
const LEAST = 15;

export const roofThick = (d: Design): number => Math.max(ROOF, 1.5 * d.wall);
/** The ceiling inside leans out by no more than this, so that it prints without supports. */
const CEILING = Math.tan((60 * Math.PI) / 180);
/** What is hollow below the roof. */
export function roomUnder({ Manifold }: Kernel, d: Design, hollow: Manifold): Manifold {
  const top = d.height - roofThick(d);
  const far = d.diameter;
  const tent = Manifold.revolve(
    [
      [
        [0, -far],
        [far, -far],
        [far, top - far / CEILING],
        [0, top],
      ],
    ],
    128,
  );
  return hollow.intersect(tent);
}
/** From where to where it really goes, in mm, above what has to stay closed. */
export function windowAt(d: Design, closed = d.floor): { low: number; high: number } {
  const most = d.height - roofThick(d) - ABOVE;
  const low = Math.max(closed + BELOW, Math.min(most - LEAST, d.windowLow * d.height));
  return { low, high: Math.min(most, low + Math.max(LEAST, d.windowHigh * d.height)) };
}

/** Whether there is a place for one. */
export const roomy = ({ low, high }: { low: number; high: number }): boolean => high - low >= LEAST;

/** What to cut away in front of the pot's middle; above `closed` mm. */
export function window({ CrossSection, Manifold }: Kernel, d: Design, closed: number): Manifold {
  const { low, high } = windowAt(d, closed);
  const s = surface(d);
  const n = 96;
  // Round below, where it is widest, and narrower towards the roof, as an egg is.
  const at = Array.from({ length: n }, (_, i) => {
    const w = (2 * Math.PI * i) / n;
    return [Math.sin(w) * (1 - 0.18 * (1 - Math.cos(w)) * 0.5), (1 - Math.cos(w)) / 2] as const;
  });
  const middle = low + 0.45 * (high - low);
  const half =
    d.windowWide * s.base(s.back(d.windowAround / 360, middle / d.height), middle / d.height);
  const far = d.diameter / 2 + standsOut(d) + 20;
  const shape = new CrossSection([at.map(([x, t]) => [x * half, low + t * (high - low)])]);
  // Upright, from the middle to the front.
  const cutter: Manifold = Manifold.extrude(shape, far).rotate([90, 0, 0]);
  return cutter.rotate([0, 0, d.windowAround]);
}
