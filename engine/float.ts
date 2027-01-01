// What shows from above how much water is in the reservoir: a closed, hollow box that swims below
// the insert, and a stem that stands in it and comes up through the tube to fill in water.
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";

/** The heaviest usual filament, in g per mm³, and a little for walls that are printed too thick. */
const HEAVY = 0.00127 * 1.08;
/** Its walls, two lines wide, its floor and its roof, which is a short bridge, in mm. */
const BOX = { wall: 0.84, floor: 0.8, roof: 1 };
/** How far it reaches to the sides and to the middle, and how far it stays from all around it. */
const WIDE = 13;
const DEEP = 8;
const AWAY = 1.5;
/** How far the stem may be from the middle of the tube, so that it does not touch it, in mm. */
const OFF = 4;
/** So much of it stays above the water, in mm. */
const DRY = 2.5;
/** It has to move at least so far, or there is nothing to see, in mm. */
const TRAVEL = 6;
const STEM = { wide: 3, thick: 1.6, head: 4, play: 0.15, above: 8, deep: 4 };

export interface Around {
  /** Where the tube is. */
  at: readonly [number, number];
  /** What is free below the insert but for the ring, seen from above. */
  room: CrossSection;
  /** How deep the water is when it is full. */
  water: number;
  /** The top of the tube and that of the pot, above the pot's floor. */
  tube: number;
  top: number;
}

export interface Float {
  box: Manifold;
  /** As it is printed, and as it stands in the box. */
  stem: { flat: Manifold; upright: Manifold };
  /** What the ring has to leave free. */
  free: CrossSection;
  /** How deep it lies in the water, and how far it rises from empty to full, in mm. */
  sinks: number;
  rises: number;
}

/** The ring that the insert stands on, with a gap for the float. */
export function notched(ring: Manifold, { free }: Float): Manifold {
  const { min, max } = ring.boundingBox();
  const gap = free.extrude(max[2] - min[2] + 2).translate([0, 0, min[2] - 1]);
  const pieces = ring.subtract(gap).decompose();
  return pieces.reduce((a, b) => (b.volume() > a.volume() ? b : a), pieces[0] ?? ring);
}

/** All stands on the pot's floor, as if there were no water. */
export function float(kernel: Kernel, a: Around): Float {
  const { CrossSection, Manifold } = kernel;
  const free = a.room.offset(-AWAY, "Round", 2, 64);
  const sleeve = CrossSection.square([STEM.wide + 2.4, STEM.thick + 2.4], true);
  // Where the foot is narrower than the insert the stem is not in the middle of its tube.
  let found: { x: number; y: number; shape: CrossSection } | undefined;
  for (let off = 0; off <= OFF && !found; off += OFF / 4)
    for (let way = 0; way < (off > 0 ? 12 : 1) && !found; way++) {
      const w = (Math.PI * way) / 6;
      const [x, y] = [a.at[0] + off * Math.cos(w), a.at[1] + off * Math.sin(w)];
      const own = CrossSection.square([2 * WIDE, 2 * DEEP], true)
        .translate([x, y])
        .intersect(free)
        // Round corners, and nothing that is too narrow to have a hollow.
        .offset(-2, "Round", 2, 32)
        .offset(2, "Round", 2, 32);
      const around = sleeve.translate([x, y]);
      const shape = own.decompose().find((one) => around.subtract(one).isEmpty());
      if (shape) found = { x, y, shape };
    }
  if (!found) throw new Error("There is no room for a float.");
  const { x, y, shape } = found;
  const hollow = shape.offset(-BOX.wall, "Round", 2, 32);
  const length = Math.max(a.tube, a.top) + STEM.above;
  for (let high = 8; high <= 20; high++) {
    const travel = a.water - high - 0.5;
    if (travel < TRAVEL) break;
    // The stem stands on the floor of the box, in a sleeve.
    const slot = CrossSection.square([STEM.wide + 2 * STEM.play, STEM.thick + 2 * STEM.play], true);
    const from = high - STEM.deep;
    const box = Manifold.extrude(shape, high)
      .subtract(
        Manifold.extrude(hollow, high - BOX.floor - BOX.roof)
          .translate([0, 0, BOX.floor])
          .subtract(Manifold.extrude(sleeve.translate([x, y]), high)),
      )
      .subtract(Manifold.extrude(slot, high).translate([x, y, from]));
    const flat = stem(length - from, a.tube - from, travel);
    const weight = (box.volume() + flat.volume()) * HEAVY;
    const sinks = weight / (shape.area() / 1000);
    if (sinks > high - DRY) continue;
    return {
      box,
      stem: {
        flat,
        upright: flat
          .translate([0, 0, -STEM.thick / 2])
          .rotate([90, 0, 0])
          .translate([x, y, from]),
      },
      free: shape.offset(AWAY, "Round", 2, 32),
      sinks,
      rises: travel,
    };
  }
  throw new Error("There is not enough water for a float.");

  /** Lies along y; the two notches are level with the tube when it is empty and when it is full. */
  function stem(long: number, empty: number, travel: number): Manifold {
    let all = CrossSection.square([STEM.wide, long])
      .translate([-STEM.wide / 2, 0])
      .add(CrossSection.circle(STEM.head, 32).translate([0, long]));
    for (const at of [empty, empty - travel])
      for (const side of [-1, 1])
        all = all.subtract(
          CrossSection.square([1, 1], true)
            .rotate(45)
            .translate([(side * STEM.wide) / 2, at]),
        );
    return Manifold.extrude(all, STEM.thick);
  }
}
