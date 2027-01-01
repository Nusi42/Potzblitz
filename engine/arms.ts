// A pot with two to six arms that are one pot, each with an opening at its end. Each arm is made
// upright, with all that is on it, and then bent over the ground towards the middle.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Pixels } from "../kit/print/picture.ts";
import type { Triangles } from "../kit/print/stl.ts";
import type { Design } from "./design.ts";
import { grooved, whole } from "./extras.ts";
import { marked } from "./marks.ts";
import { shell } from "./shell.ts";
import { TURN } from "./turn.ts";
import { standsOut, surface } from "./surface.ts";
import { cutUp, type Zone } from "./zones.ts";

/** So much of the radius is cut off below, so that it stands and does not lean out too far. */
const FOOT = 0.3;
/** An arm goes straight up at least so far above the bend, in mm. */
const STRAIGHT = 5;
/** The arms overlap so far in the middle, in mm, so that they are one. */
const OVER = 0.05;
/** The floor reaches so far into the wall, in mm, as both are bent from different triangles. */
const INTO = 0.3;
/** Longer edges are split before they are bent, in mm. */
const FINE = 4;
/** The steepest ceiling inside that needs no supports, from level ground. */
const CEILING = (35 * Math.PI) / 180;

/** The widest radius of an arm near the bend, with its pattern. */
const wide = (d: Design): number => d.diameter / 2 + standsOut(d);

/** The height of each arm after the first, as a part of it. */
export const LOWER = ["armLow", "armLow3", "armLow4", "armLow5", "armLow6"] as const;

export interface Lie {
  /** The radius of the bend, and how far an arm goes straight from the middle before it. */
  bend: number;
  flat: number;
  /** The ground, below the middle of the bend. */
  ground: number;
  /** Each arm's height. */
  high: [number, ...number[]];
}

/** How the arms lie. */
export function armsOf(d: Design): Lie {
  const bend = wide(d) + d.armGap / 2;
  // Neighbours are as far apart as two are, so more of them stand on a wider ring.
  const flat = d.armCount > 2 ? bend / Math.sin(Math.PI / d.armCount) - bend : 0;
  // What lies down is the side that is away from the middle.
  const s = surface({ ...d, halved: true });
  const reach = (a: number) => s.base(a, 0) * Math.sin(TURN * s.turned(a, 0));
  const tube = Math.max(...Array.from({ length: 360 }, (_, i) => reach(i / 360)));
  const ground = -(bend + tube) + FOOT * tube;
  const least = STRAIGHT - ground;
  const high = Math.max(least, d.height);
  const lower = LOWER.slice(0, d.armCount - 1).map((key) => Math.max(least, d[key] * high));
  return { bend, flat, ground, high: [high, ...lower] };
}

/** One of the arms as it is before it is bent: a pot without a floor, as high as it is long. */
export function armOf(d: Design, which = 0): Design {
  const { bend, flat, ground, high } = armsOf(d);
  const long = (h: number) => flat + (Math.PI / 2) * bend + h + ground;
  const own = long(high[which] ?? high[0]);
  // What is repeated upwards is as high on all, and what rises or turns does so as fast.
  const part = own / long(high[0]);
  const times = (n: number) => Math.max(1, Math.round(n * part));
  return {
    ...d,
    ...{ form: "top", halved: true, height: own, floor: 0 },
    ...{ twist: d.twist * part, stripeTurns: d.stripeTurns * part },
    ...{ rows: times(d.rows), restRows: times(d.restRows), stripeRows: times(d.stripeRows) },
    rimZone: Math.min(0.95, d.rimZone / part),
    footZone: Math.min(0.95, d.footZone / part),
    plain: Math.min(0.95, d.plain / part),
  };
}

export interface Arms {
  /** What the pot is, and the places on it that have a filament of their own. */
  pot: Manifold;
  zones: { name: Zone; solid: Manifold; turn: number }[];
  marks: { name: "picture" | "text"; solid: Manifold; colour?: string }[];
  /** What is filled up to its lower rim, and that in ml. */
  room: Manifold;
  holds: number;
  problems: string[];
}

export function arms(kernel: Kernel, d: Design, step: number, pixels?: Pixels): Arms {
  const { Manifold, Mesh } = kernel;
  const { bend, flat, ground, high } = armsOf(d);
  const many = high.length > 2;
  const problems: string[] = [];
  const attempt = (work: () => void) => {
    try {
      work();
    } catch (e) {
      problems.push(e instanceof Error ? e.message : String(e));
    }
  };
  const solid = (m: Triangles) =>
    new Manifold(new Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.triangles }));
  /** Bends an arm; the ceiling of what is hollow is made steeper where it lies. */
  const bent = (m: Manifold, which: number, hollow = false): Manifold => {
    const out = m.refineToLength(FINE).warp((p) => {
      const along = p[2] - OVER;
      const past = along - flat;
      const turn = Math.min(Math.PI / 2, Math.max(0, past / bend));
      const beyond = past < 0 ? past : past - turn * bend;
      let [x, y] = [p[0], p[1]];
      if (hollow && x < 0) {
        const r = Math.hypot(x, y);
        const up = Math.atan2(Math.abs(y), -x);
        const roof = 1 / (Math.cos(up) + Math.sin(up) * Math.tan(CEILING));
        // It fades out where the arm is steep enough by itself.
        const much = Math.min(1, Math.max(0, (Math.cos(turn) - 0.5) / 0.25));
        const to = 1 - much * (1 - Math.min(1, roof));
        if (r > 0) [x, y] = [x * to, y * to];
      }
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      [p[0], p[1], p[2]] = [
        flat + (bend + x) * s + (past < 0 ? beyond : 0),
        y,
        -(bend + x) * c + (past < 0 ? 0 : beyond),
      ];
    });
    if (which === 0) return out;
    return many ? out.rotate([0, 0, (360 * which) / high.length]) : out.mirror([1, 0, 0]);
  };
  /** What is nearer to this arm than to the others, as more than two reach into each other. */
  const nearer = (m: Manifold, which: number, over = 0): Manifold => {
    if (!many) return m;
    const far = 2000;
    const wide = far * Math.tan(Math.PI / high.length);
    const slice = new kernel.CrossSection([
      [
        [0, 0],
        [far, -wide],
        [far, wide],
      ],
    ]);
    const part = Manifold.extrude(slice, 2 * far).translate([-over, 0, -far]);
    return m.intersect(part.rotate([0, 0, (360 * which) / high.length]));
  };

  const wholes: Manifold[] = [];
  const rooms: Manifold[] = [];
  const pots: Manifold[] = [];
  const zones: Arms["zones"] = [];
  const marks: Arms["marks"] = [];
  let lowest = Infinity;
  for (const which of high.keys()) {
    const arm = armOf(d, which);
    const made = shell(arm, step);
    if (!made.apart) continue;
    const hollow = solid(made.apart.hollow);
    const full = solid(shell(arm, step, step, true));
    lowest = Math.min(lowest, made.top - OVER - flat - (Math.PI / 2) * bend);
    let pot = full.subtract(hollow);
    if (d.bands > 0)
      attempt(() => {
        pot = pot.subtract(grooved(kernel, arm, step));
      });
    const own: Arms["marks"] = [];
    // They are on the first arm, which is the highest.
    if (which === 0)
      for (const name of ["picture", "text"] as const)
        attempt(() => {
          const done = marked(
            kernel,
            arm,
            pot,
            d[name],
            name === "picture" ? pixels : undefined,
            step,
          );
          pot = done.pot;
          // A text goes over the picture.
          if (name === "text")
            for (const m of own) for (const o of done.own) m.solid = m.solid.subtract(o.solid);
          own.push(...done.own.map((o) => ({ name, ...o })));
        });
    marks.push(...own.map((m) => ({ ...m, solid: nearer(bent(m.solid, which), which) })));
    const cut = cutUp(kernel, arm, pot, step);
    // Bent with its colours and cut once more at the end: bent by itself, each of them would leave
    // gaps of up to 0.1 mm beside the others.
    if (cut.pot.volume() >= 1)
      pots.push(bent(Manifold.union([pot, ...own.map((m) => m.solid)]), which));
    for (const { name, solid, turn } of cut.own) {
      const one = nearer(bent(solid, which), which);
      const same = zones.find((z) => z.name === name && z.turn === turn);
      if (same) same.solid = same.solid.add(one);
      else zones.push({ name, solid: one, turn });
    }
    const wide = shell({ ...arm, wall: arm.wall - Math.min(INTO, arm.wall / 4) }, step).apart;
    wholes.push(bent((wide ? solid(wide.hollow) : hollow).intersect(full), which));
    // Each ends where the next begins, or a section with notches would leave holes in the middle.
    rooms.push(nearer(bent(hollow, which, true), which, 2 * OVER));
  }
  const onGround = (m: Manifold) => m.trimByPlane([0, 0, 1], ground);
  const room = Manifold.union(rooms).trimByPlane([0, 0, 1], ground + d.floor);
  // The floor, and what the steeper ceiling takes of the hollow.
  const more = Manifold.union(wholes).subtract(room).trimByPlane([0, 0, -1], 0);
  const filled = room.trimByPlane([0, 0, -1], -lowest);
  const own = [...zones, ...marks];
  let pot = Manifold.union([...pots, more]);
  // The walls of more than two begin within the hollow of the others.
  if (many) {
    pot = pot.subtract(room);
    for (const o of own) o.solid = o.solid.subtract(room);
  }
  // Made simpler before the others are cut out, or it would reach into them again.
  pot = pot.simplify(0.01);
  if (own.length > 0) pot = pot.subtract(Manifold.union(own.map((o) => o.solid)));
  for (const o of own) o.solid = onGround(o.solid);
  return {
    pot: whole(onGround(pot)),
    zones: zones.filter((z) => z.solid.volume() >= 1),
    marks: marks.filter((m) => !m.solid.isEmpty()),
    room: filled,
    holds: filled.volume() / 1000,
    problems,
  };
}
