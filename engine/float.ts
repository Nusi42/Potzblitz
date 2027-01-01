// What shows from above how much water is in the reservoir: a closed, hollow box that swims below
// the insert, and a stem that stands in it and comes up through the tube to fill in water. Or a box
// that is open below for cork or foam, so it swims even where water gets in; its lid is an extra.
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { FLOATS } from "./design.ts";

/** The heaviest usual filament, in g per mm³, and a little for walls that are printed too thick. */
const HEAVY = 0.00127 * 1.08;
/** Its walls, two lines wide, its floor and its roof, which is a short bridge, in mm. */
const BOX = { wall: 0.84, floor: 0.8, roof: 1 };
/** The lid of a box to fill: its plate, and the rim that goes into the box, with play on each side. */
const LID = { plate: 0.8, rim: 2, wall: 0.84, play: 0.05 };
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
/** What cork weighs when it is a little wet, in g per mm³; foam is much lighter. */
const CORK = 0.00022;
const STEM = { wide: 3, thick: 1.6, head: 4, play: 0.15, above: 15, deep: 4 };
/**
 * The plates that say how much there is, without a word: a drop that is filled for full, and the
 * line around one for empty. Level with the tube is their lower end.
 */
const MARK = { wide: 5.6, long: 7, drop: 1.9, line: 0.6, into: 0.6 };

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
  /** A closed box of air, or one to fill with cork or foam. */
  of: (typeof FLOATS)[number];
}

export interface Float {
  /** Each as it is printed, and in its place: the box, and its lid if it has one. */
  boxes: { flat: Manifold; upright: Manifold }[];
  /** How wide, deep and high the room for cork or foam is, in mm. */
  cork?: [number, number, number];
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
  const slot = CrossSection.square([STEM.wide + 2 * STEM.play, STEM.thick + 2 * STEM.play], true);
  const highs = Array.from({ length: 13 }, (_, i) => 8 + i);
  // Sheets of cork and foam are 10 mm thick, so that comes first.
  const extra = a.of === "air" ? 0 : BOX.roof + LID.plate;
  for (const high of a.of === "air" ? highs : [10 + extra, ...highs]) {
    const travel = a.water - high - 0.5;
    if (travel < TRAVEL) continue;
    // The stem stands on the floor of the box, in a sleeve.
    const from = high - STEM.deep;
    const thick = high - extra;
    /** Printed on its roof, so nothing is a bridge, and open below. */
    const toFill = () => {
      const upright = Manifold.extrude(shape, high - LID.plate)
        .translate([0, 0, LID.plate])
        .subtract(
          Manifold.extrude(hollow, thick)
            .translate([0, 0, LID.plate])
            .subtract(Manifold.extrude(sleeve.translate([x, y]), high).translate([0, 0, from - 1])),
        )
        .subtract(Manifold.extrude(slot, high).translate([x, y, from]));
      const rim = hollow.offset(-LID.play, "Round", 2, 32);
      const lid = Manifold.extrude(shape, LID.plate).add(
        Manifold.extrude(
          rim.subtract(rim.offset(-LID.wall, "Round", 2, 32)),
          LID.rim + 0.01,
        ).translate([0, 0, LID.plate - 0.01]),
      );
      const flat = upright.rotate([180, 0, 0]).translate([0, 0, high]);
      return [
        { flat, upright },
        { flat: lid, upright: lid },
      ];
    };
    const closed = () =>
      Manifold.extrude(shape, high)
        .subtract(
          Manifold.extrude(hollow, high - BOX.floor - BOX.roof)
            .translate([0, 0, BOX.floor])
            .subtract(Manifold.extrude(sleeve.translate([x, y]), high)),
        )
        .subtract(Manifold.extrude(slot, high).translate([x, y, from]));
    const boxes =
      a.of === "box" ? toFill() : [closed()].map((box) => ({ flat: box, upright: box }));
    const flat = stem(length - from, a.tube - from, travel);
    const weight =
      (boxes.reduce((sum, { flat }) => sum + flat.volume(), 0) + flat.volume()) * HEAVY +
      (a.of === "air" ? 0 : hollow.area() * thick * CORK);
    const sinks = weight / (shape.area() / 1000);
    if (sinks > high - DRY) continue;
    const { min, max } = hollow.bounds();
    return {
      boxes,
      ...(a.of !== "air" ? { cork: [max[0] - min[0], max[1] - min[1], thick] } : {}),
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

  /** Lies along y; level with the tube is one plate when it is empty, the other when it is full. */
  function stem(long: number, empty: number, travel: number): Manifold {
    let all = CrossSection.square([STEM.wide, long])
      .translate([-STEM.wide / 2, 0])
      .add(CrossSection.circle(STEM.head, 32).translate([0, long]));
    // As long as there is room for between the two.
    const size = Math.min(1, (travel - 1) / MARK.long);
    const marks = [
      { at: empty, filled: false },
      { at: empty - travel, filled: true },
    ].map(({ at, filled }) => ({
      plate: CrossSection.square([MARK.wide, size * MARK.long]).translate([-MARK.wide / 2, at]),
      drop: drop(filled)
        .scale(size)
        .translate([0, at + size * (MARK.long / 2 - 0.7)]),
    }));
    for (const { plate } of marks) all = all.add(plate);
    const drops = CrossSection.union(marks.map((m) => m.drop));
    return Manifold.extrude(all, STEM.thick).subtract(
      Manifold.extrude(drops, STEM.thick).translate([0, 0, STEM.thick - MARK.into]),
    );
  }

  /** Around the middle of its round end. */
  function drop(filled: boolean): CrossSection {
    const tip = CrossSection.circle(0.1, 8).translate([0, 1.9 * MARK.drop]);
    const all = CrossSection.hull([CrossSection.circle(MARK.drop, 32), tip]);
    return filled ? all : all.subtract(all.offset(-MARK.line, "Round", 2, 32));
  }
}
