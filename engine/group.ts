// Pots that join: others around the one in the middle, each as if it had been pushed into it
// and cut away. Every pot is closed by itself, so the group may be larger than any print bed and
// still no seam has to hold water. Dovetails on the middle one slide into the others from above.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";
import { grooved } from "./extras.ts";
import { shell } from "./shell.ts";
import { straight, surface } from "./surface.ts";
import { TURN } from "./turn.ts";

/** Between two pots, in mm: more than their first layers are pressed wide. */
export const GAP = 0.4;
/** The first layers are pressed wide: up to here each pot stays so much further away, in mm. */
export const PRESSED = { high: 0.4, by: 0.3 };
/** A dovetail: how far it stands out, half its width there and at the pot, and its height. */
export const TAIL = { out: 5, tip: 6, root: 3.5, high: 14 };
/** The wall around a slot: behind it, and at its sides. */
export const WALLED = { behind: 2.5, beside: 3 };
const STEPS = 60;

/** Why nothing can stand around this pot, if so. */
export type Alone = "place" | "round" | "open" | "vase" | "leans";
export function alone(d: Design): Alone | undefined {
  if (d.solid) return "vase";
  if (d.use !== "stand" || d.legs !== "none") return "place";
  if (d.section !== "round") return "round";
  if (d.leaning !== "none" && !straight(d)) return "leans";
  return d.open === "none" ? undefined : "open";
}
export const grouped = (d: Design): boolean => d.around > 0 && alone(d) === undefined;

/** How the others are watered: closed, on trays, or with a reservoir. */
export function watering(d: Design): "none" | "saucer" | "cord" {
  if (d.aroundWater !== "same") return d.aroundWater;
  if (d.water === "cup" || d.water === "cord") return "cord";
  return d.water === "none" || d.water === "tubes" ? "none" : "saucer";
}
/** Whether the one in the middle stands on a tray that is cut like it. */
export const middleTray = (d: Design): boolean => d.water === "saucer" || d.water === "wrap";

/** One of the outer pots alone: as the middle one, with patterns of the same size. */
export function outer(d: Design): Design {
  const part = d.aroundWide;
  const less = (n: number, least = 1) => Math.max(least, Math.round(n * part));
  return {
    ...d,
    ...{ around: 0, water: d.water === "wrap" ? "wrap" : "none", diameter: d.diameter * part },
    ...{ count: less(d.count), restCount: less(d.restCount) },
    ...{ rimCount: less(d.rimCount), zoneWaves: less(d.zoneWaves, 2) },
    stripeCount: less(d.stripeCount),
  };
}

type Profile = [r: number, z: number][];
/** The widest and the narrowest radius at even heights, with the pattern. */
function radii(d: Design): { wide: number[]; narrow: number[]; high: number } {
  const s = surface(d);
  const [wide, narrow]: [number[], number[]] = [[], []];
  let high = Infinity;
  const each = Array.from({ length: 360 }, (_, i) => i / 360);
  for (const a of each) high = Math.min(high, s.z(a, 1));
  for (let j = 0; j <= STEPS; j++) {
    const v = j / STEPS;
    let [most, least] = [0, Infinity];
    for (const a of each)
      // Close enough together to meet the peaks of a pattern between two heights.
      for (const u of [v, Math.min(1, v + 0.33 / STEPS), Math.min(1, v + 0.67 / STEPS)]) {
        most = Math.max(most, s.outer(a, u), s.base(a, u));
        least = Math.min(least, s.outer(a, u), s.base(a, u));
      }
    wide.push(most);
    narrow.push(least);
  }
  return { wide, narrow, high };
}
/** Going sideways through a wall that leans takes more than its thickness. */
const slanted = (r: readonly number[], j: number, step: number) => {
  const slope = ((r[Math.min(STEPS, j + 1)] ?? 0) - (r[Math.max(0, j - 1)] ?? 0)) / (2 * step);
  return Math.min(2.5, Math.hypot(1, slope));
};

/**
 * A dovetail that looks to the front, so much larger all around, up to a height. `r` is where the
 * outside of the pot is, `back` where it begins inside, and `top` where it ends itself.
 */
export function dovetail(
  kernel: Kernel,
  { r, back, top }: { r: number; back: number; top: number },
  more: number,
  up: number,
): Manifold {
  const end = r + GAP + TAIL.out + more;
  // From its own width at the pot it gets wider by the same all the way.
  const wide = (y: number) =>
    TAIL.root + more + ((TAIL.tip - TAIL.root) * Math.max(0, y - r)) / (GAP + TAIL.out);
  const low = top - TAIL.high - more;
  // Seen from above; it has a waist, which a hull would fill.
  const shape: [number, number][] = [
    [-wide(r), -back],
    [-wide(r), -r],
    [-wide(end), -end],
    [wide(end), -end],
    [wide(r), -r],
    [wide(r), -back],
  ];
  // Below it goes back to the wall by 45°, which prints without supports.
  const deep = end - back;
  return new kernel.CrossSection([shape])
    .extrude(up - low + deep)
    .translate([0, 0, low - deep])
    .trimByPlane([0, Math.SQRT1_2, Math.SQRT1_2], (low - end) * Math.SQRT1_2);
}

export interface Group {
  /** The dovetails to add to the pot in the middle. */
  tails: Manifold;
  /** An outer pot where it stands by itself, looking to the front, and what it looks like. */
  side: Manifold;
  /** The same without its hollow, and that hollow, which is open at `top`. */
  full: Manifold;
  hollow: Manifold;
  top: number;
  design: Design;
  /** How far from the middle they are, and around it, in turns. */
  away: number;
  at: (i: number) => number;
  /** Puts something of it to its place beside the middle one. */
  put: (m: Manifold, i: number) => Manifold;
}

/** `ground` is how high the trays are, 0 without any: the dovetails stay above them and the floors. */
export function group(kernel: Kernel, d: Design, step: number, ground = 0): Group {
  const { Manifold } = kernel;
  const own = outer(d);
  const [mid, it] = [radii(d), radii(own)];
  const top = d.height + Math.abs(d.rimHeight) + 5;
  const rise = d.height / STEPS;
  // The one in the middle comes from above, so nothing may be narrower than what is below.
  let most = 0;
  const reach = mid.wide.map((r) => (most = Math.max(most, r)));
  // As far up as it is widest, so that both have a wall there.
  const widest = mid.wide.findLastIndex((r) => r > most - 0.3);
  // Below, a dovetail goes back to the wall by 45°, which takes longer where the foot is narrow.
  let lowest = TAIL.high + 12;
  if (ground > 0)
    for (let j = 0; j * rise < ground + d.floor + rise; j++)
      lowest = Math.max(
        lowest,
        TAIL.high + j * rise + most + GAP + TAIL.out + 2 * d.aroundPlay - (mid.narrow[j] ?? 0) + 1,
      );
  if (ground > 0 && lowest > mid.high) throw new Error("The pots around it are too small to join.");
  const at = Math.min(mid.high, Math.max(lowest, widest * rise));
  const rs = Math.max(...it.wide);
  const away = most + d.aroundOut * rs;
  // How far around the two touch, where both are widest.
  const wedge = d.around > 2 ? Math.PI / d.around : Math.PI;
  const meets = Math.acos(
    Math.min(1, Math.max(-1, (most ** 2 + away ** 2 - rs ** 2) / (2 * most * away))),
  );
  const half = Math.min(meets, wedge - 0.02);
  const room = half * most;
  if (room < TAIL.tip + 5) throw new Error("The pots around it are too small to join.");
  const angles = room > 24 ? [-0.52 * half, 0.52 * half] : [0];

  const turned = (profile: Profile) => Manifold.revolve([profile], 180);
  /** All within the middle pot and this much more. */
  const near = (more: (j: number) => number) =>
    turned([
      [0, -1],
      [(reach[0] ?? 0) + more(0), -1],
      ...reach.map((r, j): [number, number] => [r + more(j), j * rise]),
      [most + more(STEPS), top],
      [0, top],
    ]).translate([0, away, 0]);
  /** The part of it that is its own, between the planes to its neighbours. */
  const mine = (m: Manifold, by: number) => {
    if (d.around < 3) return m;
    const [c, s] = [Math.cos(wedge), Math.sin(wedge)];
    return m.trimByPlane([-c, -s, 0], by - s * away).trimByPlane([c, -s, 0], by - s * away);
  };
  /** A dovetail of the middle pot, so much larger, up to a height. */
  const tail = (a: number, more: number, up: number) =>
    dovetail(kernel, { r: most, back: 0.6 * most, top: at }, more, up).rotate([
      0,
      0,
      (360 * a) / TURN,
    ]);
  const inside = turned([
    [0, -1],
    ...mid.narrow.map((r, j): [number, number] => [Math.max(1, r - d.wall / 2), j * rise]),
    [Math.max(1, (mid.narrow[STEPS] ?? 0) - d.wall / 2), top],
    [0, top],
  ]);
  const one = Manifold.union(angles.map((a) => tail(a, 0, at)))
    .subtract(inside)
    .trimByPlane([0, 0, 1], 0);
  const each = d.around === 2 ? 0.25 : 0;
  const turn = (i: number) => 360 * (i / d.around + (d.around === 1 ? 0.25 : each));
  const tails = Manifold.union(
    Array.from({ length: d.around }, (_, i) => one.rotate([0, 0, turn(i)])),
  );

  const made = shell({ ...own, solid: true }, step);
  const mesh = { numProp: 3, vertProperties: made.positions, triVerts: made.triangles };
  let full = new Manifold(new kernel.Mesh(mesh));
  if (own.bands > 0) full = full.subtract(grooved(kernel, own, step));
  full = full.subtract(near(() => GAP));
  const low = mine(
    full.trimByPlane([0, 0, -1], -PRESSED.high).subtract(near(() => GAP + PRESSED.by)),
    GAP / 2 + PRESSED.by / 2,
  );
  full = mine(full, GAP / 2)
    .trimByPlane([0, 0, 1], PRESSED.high)
    .add(low);
  const wall = (j: number) => GAP + d.wall * slanted(reach, j, rise);
  const levels = it.narrow.flatMap((r, j): Profile => {
    const z = j * rise;
    return z <= d.floor ? [] : [[Math.max(1, r - d.wall * slanted(it.narrow, j, rise)), z]];
  });
  const hollow = mine(
    turned([
      [0, d.floor],
      // The floor is flat up to the wall.
      [levels[0]?.[0] ?? 1, d.floor],
      ...levels,
      [Math.max(1, (it.narrow[STEPS] ?? 0) - d.wall), top],
      [0, top],
    ]).subtract(near(wall)),
    GAP / 2 + d.wall,
  );
  // Around each slot the wall is thicker, beginning by 45° as well.
  const [deep, w] = [most + GAP + TAIL.out + WALLED.behind, TAIL.tip + WALLED.beside];
  const block = Manifold.cube([2 * w, 0.6 * deep, top])
    .translate([-w, -deep, at - TAIL.high - 3])
    .add(
      Manifold.hull([
        Manifold.cube([2 * w, 0.6 * deep, 0.01]).translate([-w, -deep, at - TAIL.high - 3]),
        Manifold.cube([2 * w, 0.01, 0.01]).translate([
          -w,
          -0.4 * deep,
          at - TAIL.high - 3 - 0.6 * deep,
        ]),
      ]),
    );
  const over = (m: Manifold, a: number) =>
    m.rotate([0, 0, (360 * a) / TURN]).translate([0, away, 0]);
  const blocks = Manifold.union(angles.map((a) => over(block, a)));
  const slots = Manifold.union(
    angles.map((a) => tail(a, d.aroundPlay, top).translate([0, away, 0])),
  );
  const open = hollow.subtract(blocks);
  const side = full.subtract(open).subtract(slots);
  return {
    tails,
    side,
    full,
    hollow: open.trimByPlane([0, 0, -1], -it.high),
    top: it.high,
    design: own,
    away,
    at: (i) => turn(i) / 360,
    put: (m, i) => m.translate([0, -away, 0]).rotate([0, 0, turn(i)]),
  };
}
