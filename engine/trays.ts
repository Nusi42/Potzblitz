// Watering for pots that join. The lowest part of a pot becomes a tray: where another pot is
// beside it, it is cut like the pot, and on its free side it stands out. An inner pot for the
// others follows whatever shape is left of their hollow.
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";
import { PLAY, tubes } from "./extras.ts";

/** The wall of a tray, and what stays free between two of them. */
const WALL = 2;
const APART = 0.6;
/** Half of how wide it has to be to go on. */
const NARROW = 6;
/** How far it stands out: to see the water, or close around the pot. */
const OUT = { saucer: 10, wrap: WALL + 0.6 };
/** What the pot stands on in it. */
const POST = { r: 3, apart: 24 };

/** How high the trays of a group are: the pots are so much shorter and stand on them. */
export const trayHigh = (d: Design): number => Math.min(20, Math.max(11, 0.12 * d.height));

const box = (m: CrossSection) => m.bounds();
/** Places inside an area, far from each other, the first as deep in it as can be. */
export function spots(area: CrossSection, edge: number, most: number, apart: number) {
  const within = area.offset(-edge, "Round");
  if (within.isEmpty()) return [];
  // As deep as can be: shrink it until it is nearly gone.
  const { min, max } = box(within);
  // Shrunk by more than fits, some curves leave a rest that lies outside.
  const shrunk = (by: number) => within.offset(-by, "Round").intersect(within);
  let [low, high] = [0, Math.min(max[0] - min[0], max[1] - min[1]) / 2];
  for (let i = 0; i < 16; i++) {
    const half = (low + high) / 2;
    if (shrunk(half).isEmpty()) high = half;
    else low = half;
  }
  const deep = shrunk(low * 0.98);
  const b = box(deep);
  const [x, y] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
  // The middle of a crescent is not in it: then what is nearest to that.
  const rings = within.toPolygons();
  const first = inside(rings, x, y)
    ? undefined
    : deep
        .toPolygons()
        .flat()
        .sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0];
  const out: [number, number][] = [first ? [first[0], first[1]] : [x, y]];
  const step = Math.max(2, (max[0] - min[0]) / 24);
  const all: [number, number][] = [];
  for (let x = min[0]; x <= max[0]; x += step)
    for (let y = min[1]; y <= max[1]; y += step) if (inside(rings, x, y)) all.push([x, y]);
  while (out.length < most) {
    let [best, far]: [[number, number] | undefined, number] = [undefined, apart];
    for (const p of all) {
      const near = Math.min(...out.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
      if (near > far) [best, far] = [p, near];
    }
    if (!best) break;
    out.push(best);
  }
  return out;
}
function inside(rings: readonly (readonly [number, number])[][], x: number, y: number): boolean {
  let odd = false;
  for (const ring of rings)
    ring.forEach(([x1, y1], i) => {
      const [x0, y0] = ring.at(i - 1) ?? [0, 0];
      if (y0 > y !== y1 > y && x < x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)) odd = !odd;
    });
  return odd;
}

/** What lies in all of these cuts through a body. */
const common = (m: Manifold, from: number, to: number, steps: number): CrossSection => {
  let all = m.slice(from);
  for (let i = 1; i <= steps; i++) all = all.intersect(m.slice(from + ((to - from) * i) / steps));
  return all;
};
const above = (m: Manifold, z: number) => m.trimByPlane([0, 0, 1], z);
const below = (m: Manifold, z: number) => m.trimByPlane([0, 0, -1], -z);

/** Holes in the floor of a pot, wherever there is one. */
export function drain(kernel: Kernel, pot: Manifold, floor: CrossSection, z: number, deep: number) {
  const tube = tubes(kernel);
  const at = spots(floor, 5, 7, 14);
  if (at.length === 0) return pot;
  return pot.subtract(kernel.Manifold.union(at.map(([x, y]) => tube(3, deep, x, y, z))));
}

export interface OnTray {
  /** The pot above and the tray below, both where they are. */
  pot: Manifold;
  tray: Manifold;
}
/**
 * Parts a pot into itself and a tray. `full` is the pot without its hollow, and `others` are those
 * beside it, as full; `pot` may have more on its outside that is not to be cut.
 */
export function onTray(
  kernel: Kernel,
  d: Design,
  { pot, full, others }: { pot: Manifold; full: Manifold; others: readonly Manifold[] },
): OnTray {
  const { Manifold } = kernel;
  const tube = tubes(kernel);
  const high = trayHigh(d);
  const wrap = d.water === "wrap";
  const lip = wrap ? Math.max(high + 6, d.trayHigh * Math.min(d.height, 1.5 * d.diameter)) : high;
  const out = wrap ? OUT.wrap : OUT.saucer;
  /** All of a pot that is as low as the tray, seen from above. */
  const seen = (m: Manifold) => below(m, lip).project();
  const own = seen(full);
  let free = own.offset(out, "Round");
  for (const other of others) free = free.subtract(seen(other).offset(out + APART, "Round"));
  const foot = common(full, 0.05, high - 0.05, 6);
  // Without what is left between two others, behind a narrow place, and without slivers.
  const wide = free
    .add(foot)
    .offset(-NARROW, "Round")
    .offset(NARROW, "Round")
    .decompose()
    .filter((piece) => !piece.intersect(foot).isEmpty());
  const area = kernel.CrossSection.union([...wide, foot])
    .offset(-1.6, "Round")
    .offset(1.6, "Round");
  const hollow = area.offset(-WALL, "Round");
  const base = full.slice(high + 0.05);
  const stands = spots(base.intersect(hollow), POST.r + 0.5, 40, POST.apart);
  if (stands.length === 0) throw new Error("A pot is too small for a tray.");
  let tray = area
    .extrude(high)
    .add(below(full, high))
    .subtract(hollow.extrude(high).translate([0, 0, d.floor]));
  if (wrap)
    tray = tray.add(
      area
        .subtract(hollow)
        .subtract(own.offset(OUT.wrap - WALL, "Round"))
        .extrude(lip - high + 0.1)
        .translate([0, 0, high - 0.1]),
    );
  tray = tray.add(
    Manifold.union(stands.map(([x, y]) => tube(POST.r, high - d.floor + 0.1, x, y, d.floor - 0.1))),
  );
  const slab = below(above(full, high), high + d.floor);
  // It rests on the wall of the tray, so its holes are where the tray is hollow.
  const upper = above(pot, high).add(slab);
  // A hole above something it stands on would be closed.
  const wet = stands.reduce(
    (all, at) => all.subtract(kernel.CrossSection.circle(POST.r, 24).translate(at)),
    base.offset(-d.wall, "Round").intersect(hollow),
  );
  return { pot: drain(kernel, upper, wet, high - 1, d.floor + 2), tray };
}

const INNER = { wall: 1.6, floor: 2, below: 3, step: 1.5 };
const FILL = { out: 8, in: 6.6 };
const RING = 2.4;

export interface Inner {
  /** Where they are in the pot. */
  insert: Manifold;
  stand: Manifold;
  /** Where the tube to fill in water is, and its top. */
  fill: [number, number];
  high: number;
  /** What is free below it but for the ring, seen from above. */
  room: CrossSection;
  /** Of water below it, in ml. */
  water: number;
}
/** An inner pot above water, in a hollow of any shape that is open at `top`. */
export function innerPot(kernel: Kernel, d: Design, hollow: Manifold, top: number): Inner {
  const { Manifold } = kernel;
  const tube = tubes(kernel);
  const low = d.floor + d.reservoir;
  const high = top - INNER.below;
  if (high - low < 25) throw new Error("The pot is too low for this much water.");
  const narrow = () => new Error("The pots around it are too small for a reservoir.");
  // From above it has to pass every narrower place on its way down.
  const n = Math.ceil((high - low) / INNER.step);
  const step = (high - low) / n;
  let room = hollow.slice(high).intersect(hollow.slice(top - 0.1));
  const levels: CrossSection[] = [];
  for (let i = n - 1; i >= 0; i--) {
    room = room.intersect(hollow.slice(low + i * step));
    levels.unshift(room.offset(-PLAY, "Round").simplify(0.02));
  }
  const [bottom] = levels;
  if (!bottom || bottom.isEmpty()) throw narrow();
  const slab = (area: CrossSection, i: number, more = 0.02) =>
    area.extrude(step + more).translate([0, 0, low + i * step]);
  const outside = Manifold.union(levels.map((area, i) => slab(area, i)));
  const first = Math.ceil(INNER.floor / step);
  const inside = Manifold.union(
    levels
      .slice(first)
      .map((_, i) =>
        slab(
          (levels[Math.max(0, first + i - 1)] ?? bottom).offset(-INNER.wall, "Round"),
          first + i,
          i === n - first - 1 ? 1 : 0.02,
        ),
      ),
  );
  // The ring it stands on, inside of whatever narrows below.
  const foot = common(hollow, d.floor + 0.1, low, 8).intersect(bottom.offset(PLAY, "Round"));
  const ring = foot.offset(-1, "Round");
  const within = ring.offset(-RING, "Round");
  // The water comes down inside of the ring.
  const fits = within.offset(-FILL.in - 0.5, "Round").intersect(bottom.offset(-FILL.out - 0.5));
  if (fits.isEmpty()) throw narrow();
  const front = box(fits).min[1];
  const strip = fits.intersect(
    new kernel.CrossSection([
      [
        [-500, front],
        [500, front],
        [500, front + 1],
        [-500, front + 1],
      ],
    ]),
  );
  const at = box(strip.isEmpty() ? fits : strip);
  const fill: [number, number] = [(at.min[0] + at.max[0]) / 2, (at.min[1] + at.max[1]) / 2];
  const free = bottom.subtract(kernel.CrossSection.circle(FILL.out + 3, 48).translate(fill));
  const holes = spots(free, 5, 6, 11);
  // Two for the cords, and the rest let out what was poured on the soil.
  if (holes.length < 2) throw narrow();
  let insert = outside
    .subtract(inside)
    .add(tube(FILL.out, high - low, fill[0], fill[1], low))
    .subtract(tube(FILL.in, high - low + 2, fill[0], fill[1], low - 1));
  insert = insert.subtract(
    Manifold.union(holes.map(([x, y], i) => tube(i < 2 ? 2.5 : 1.5, 10, x, y, low - 1))),
  );
  const { min, max } = box(ring);
  const wide = Math.max(max[0] - min[0], max[1] - min[1]);
  const [middle] = spots(ring, 1, 1, 1);
  const half = Math.min(d.reservoir * 0.34, wide * 0.12);
  const water = (hollow.trimByPlane([0, 0, -1], -low).volume() || 0) / 1000;
  let stand = ring.subtract(within).extrude(d.reservoir).translate([0, 0, d.floor]);
  for (let i = 0; i < 4; i++)
    stand = stand.subtract(
      Manifold.cube([half * Math.SQRT2, 3 * wide, half * Math.SQRT2], true)
        .rotate([0, 45, 0])
        .translate([0, 0, low - d.reservoir / 2])
        .rotate([0, 0, 45 * i + 20])
        .translate([middle?.[0] ?? 0, middle?.[1] ?? 0, 0]),
    );
  const cords = holes.slice(0, 2).map((at) => kernel.CrossSection.circle(4, 32).translate(at));
  const under = foot.subtract(kernel.CrossSection.union(cords));
  return { insert, stand, fill, high, room: under, water };
}
