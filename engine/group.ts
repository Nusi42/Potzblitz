// Pots that join: others around the one in the middle, each as if it had been pushed into it
// and cut away. Every pot is closed by itself, so the group may be larger than any print bed and
// still no seam has to hold water. Dovetails on the middle one slide into the others from above.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";
import { grooved } from "./extras.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { stacked } from "./mesh.ts";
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
export type Alone = "place" | "open" | "vase" | "leans" | "cup" | "form";
export function alone(d: Design): Alone | undefined {
  if (d.solid) return "vase";
  if (d.form !== "top") return "form";
  if (d.use !== "stand" || d.legs !== "none") return "place";
  if (d.leaning !== "none" && !straight(d)) return "leans";
  if (d.water === "moat") return "cup";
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

/** One of the outer pots alone: round, else as the middle one, with patterns of the same size. */
export function outer(d: Design): Design {
  const part = d.aroundWide;
  const less = (n: number, least = 1) => Math.max(least, Math.round(n * part));
  return {
    ...d,
    ...{ around: 0, water: d.water === "wrap" ? "wrap" : "none", diameter: d.diameter * part },
    section: "round",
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
/**
 * What a pot of any shape takes that comes from above, without what bends inwards: at each height
 * how far it reaches in each direction. Nothing is narrower than what is below.
 */
interface Reach {
  /** Its edge so much further out, as corners in turns and mm, at one of the even heights. */
  edge: (j: number, more: number) => number[];
  /** The same in one direction, where it is widest. */
  at: (turn: number) => number;
}
const WAYS = 180;
function reachOf(d: Design): Reach {
  const s = surface(d);
  const cos = Array.from({ length: WAYS }, (_, i) => Math.cos((TURN * i) / WAYS));
  const far = new Array<number>(WAYS).fill(0);
  const all = Array.from({ length: STEPS + 1 }, (_, j) => {
    for (const u of [0, 0.33, 0.67]) {
      const v = Math.min(1, (j + u) / STEPS);
      // The edge of a pattern may lie between two ways.
      const points = Array.from({ length: 2 * WAYS }, (_, i) => {
        const a = i / (2 * WAYS);
        return [TURN * s.turned(a, v), Math.max(s.outer(a, v), s.base(a, v))] as const;
      });
      for (let k = 0; k < WAYS; k++)
        for (const [w, r] of points)
          far[k] = Math.max(far[k] ?? 0, r * Math.cos(w - (TURN * k) / WAYS));
    }
    return [...far];
  });
  const edge = (j: number, more: number) =>
    Array.from({ length: WAYS }, (_, i) => {
      let r = Infinity;
      for (let n = -WAYS / 4 + 1; n < WAYS / 4; n++) {
        const to = all[j]?.[(i + n + WAYS) % WAYS] ?? 0;
        r = Math.min(r, (to + more) / (cos[Math.abs(n)] ?? 1));
      }
      return r;
    });
  const last = edge(STEPS, 0);
  return {
    edge,
    at: (turn) => {
      const x = (turn - Math.floor(turn)) * WAYS;
      const i = Math.floor(x);
      const [p = 0, q = 0] = [last[i % WAYS], last[(i + 1) % WAYS]];
      return p + (q - p) * (x - i);
    },
  };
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

export interface Side {
  /** Where it stands by itself, looking to the front. */
  side: Manifold;
  /** The same without its hollow, and that hollow, which is open at `top`. */
  full: Manifold;
  hollow: Manifold;
  /** How far from the middle it is. */
  away: number;
}
export interface Group {
  /** The dovetails to add to the pot in the middle. */
  tails: Manifold;
  /** The outer pots; around a round one they are all the same. */
  sides: Side[];
  top: number;
  design: Design;
  /** Where they are around it, in turns. */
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
  const round = d.section === "round";
  const shape = round ? undefined : reachOf(d);
  const each = d.around === 2 ? 0.25 : 0;
  const turnOf = (i: number) => i / d.around + (d.around === 1 ? 0.25 : each);
  const wedge = d.around > 2 ? Math.PI / d.around : Math.PI;
  const mesh = (m: Triangles) =>
    new Manifold(
      new kernel.Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.triangles }),
    );
  let whole = mesh(shell({ ...own, solid: true }, step));
  if (own.bands > 0) whole = whole.subtract(grooved(kernel, own, step));

  const turned = (profile: Profile) => Manifold.revolve([profile], 180);
  // What a dovetail of the one in the middle is not in: its hollow.
  const inside = round
    ? turned([
        [0, -1],
        ...mid.narrow.map((r, j): [number, number] => [Math.max(1, r - d.wall / 2), j * rise]),
        [Math.max(1, (mid.narrow[STEPS] ?? 0) - d.wall / 2), top],
        [0, top],
      ])
    : mesh(shell(d, step).apart?.hollow ?? shell(d, step));
  const wall = (j: number) => GAP + d.wall * slanted(reach, j, rise);
  const levels = it.narrow.flatMap((r, j): Profile => {
    const z = j * rise;
    return z <= d.floor ? [] : [[Math.max(1, r - d.wall * slanted(it.narrow, j, rise)), z]];
  });
  const room = turned([
    [0, d.floor],
    // The floor is flat up to the wall.
    [levels[0]?.[0] ?? 1, d.floor],
    ...levels,
    [Math.max(1, (it.narrow[STEPS] ?? 0) - d.wall), top],
    [0, top],
  ]);

  /** The outer pot in a direction, and the dovetails that hold it, where they are. */
  const made = (turn: number): { side: Side; tail: Manifold } => {
    /** How far out the one in the middle is there, `a` beside it. */
    const r = (a: number) => shape?.at(turn + a / TURN) ?? most;
    const away = r(0) + d.aroundOut * rs;
    // How far around the two touch, where both are widest.
    let meets = Math.acos(
      Math.min(1, Math.max(-1, (most ** 2 + away ** 2 - rs ** 2) / (2 * most * away))),
    );
    if (shape) {
      const inIt = (a: number) => Math.hypot(r(a) * Math.sin(a), away - r(a) * Math.cos(a)) < rs;
      meets = 0;
      while (meets < 1.5 && inIt(meets) && inIt(-meets)) meets += 0.01;
    }
    const half = Math.min(meets, wedge - 0.02);
    const long = half * r(0);
    if (long < TAIL.tip + 5) throw new Error("The pots around it are too small to join.");
    const angles = long > 24 ? [-0.52 * half, 0.52 * half] : [0];
    /** All within the middle pot and this much more. */
    const near = (more: (j: number) => number) =>
      (shape
        ? stacked(
            kernel,
            [-1, ...reach.keys(), STEPS + 1].map((n) => {
              const j = Math.min(STEPS, Math.max(0, n));
              const z = n < 0 ? -1 : n > STEPS ? top : j * rise;
              return shape.edge(j, more(j)).map((r, i) => {
                const w = TURN * (i / WAYS - turn);
                return [r * Math.sin(w), -r * Math.cos(w), z] as const;
              });
            }),
          )
        : turned([
            [0, -1],
            [(reach[0] ?? 0) + more(0), -1],
            ...reach.map((r, j): [number, number] => [r + more(j), j * rise]),
            [most + more(STEPS), top],
            [0, top],
          ])
      ).translate([0, away, 0]);
    /** The part of it that is its own, between the planes to its neighbours. */
    const mine = (m: Manifold, by: number) => {
      if (d.around < 3) return m;
      const [c, s] = [Math.cos(wedge), Math.sin(wedge)];
      return m.trimByPlane([-c, -s, 0], by - s * away).trimByPlane([c, -s, 0], by - s * away);
    };
    /** Turns what looks to the front to a dovetail's place. Beside a flat wall all point the same way. */
    const placed = (m: Manifold, a: number) =>
      round ? m.rotate([0, 0, (360 * a) / TURN]) : m.translate([r(a) * Math.sin(a), 0, 0]);
    const out = (a: number) => (round ? most : r(a) * Math.cos(a));
    /** A dovetail of the middle pot, so much larger, up to a height. */
    const tail = (a: number, more: number, up: number) => {
      // Where the wall bends inwards it begins further in.
      const back = Math.min(0.6 * out(a), round ? Infinity : 0.5 * least);
      return placed(dovetail(kernel, { r: out(a), back, top: at }, more, up), a);
    };

    let full = whole.subtract(near(() => GAP));
    const low = mine(
      full.trimByPlane([0, 0, -1], -PRESSED.high).subtract(near(() => GAP + PRESSED.by)),
      GAP / 2 + PRESSED.by / 2,
    );
    full = mine(full, GAP / 2)
      .trimByPlane([0, 0, 1], PRESSED.high)
      .add(low);
    const hollow = mine(room.subtract(near(wall)), GAP / 2 + d.wall);
    // Around each slot the wall is thicker, beginning by 45° as well.
    const block = (a: number) => {
      const [deep, w] = [out(a) + GAP + TAIL.out + WALLED.behind, TAIL.tip + WALLED.beside];
      const z = at - TAIL.high - 3;
      const thick = Manifold.cube([2 * w, 0.6 * deep, top])
        .translate([-w, -deep, z])
        .add(
          Manifold.hull([
            Manifold.cube([2 * w, 0.6 * deep, 0.01]).translate([-w, -deep, z]),
            Manifold.cube([2 * w, 0.01, 0.01]).translate([-w, -0.4 * deep, z - 0.6 * deep]),
          ]),
        );
      return placed(thick, a).translate([0, away, 0]);
    };
    const slots = angles.map((a) => tail(a, d.aroundPlay, top).translate([0, away, 0]));
    const open = hollow.subtract(Manifold.union(angles.map(block)));
    return {
      side: {
        side: full.subtract(open).subtract(Manifold.union(slots)),
        full,
        hollow: open.trimByPlane([0, 0, -1], -it.high),
        away,
      },
      tail: Manifold.union(angles.map((a) => tail(a, 0, at)))
        .subtract(inside.rotate([0, 0, -360 * turn]))
        .trimByPlane([0, 0, 1], 0)
        .rotate([0, 0, 360 * turn]),
    };
  };
  const least = Math.min(...mid.narrow);
  const first = round ? made(0) : undefined;
  const all = Array.from({ length: d.around }, (_, i) => {
    const turn = turnOf(i);
    return first ? { ...first, tail: first.tail.rotate([0, 0, 360 * turn]) } : made(turn);
  });
  const sides = all.map((one) => one.side);
  return {
    tails: Manifold.union(all.map((one) => one.tail)),
    sides,
    top: it.high,
    design: own,
    at: turnOf,
    put: (m, i) => m.translate([0, -(sides[i]?.away ?? 0), 0]).rotate([0, 0, 360 * turnOf(i)]),
  };
}
