// A pot bent to a U: two arms that are one pot, each with an opening at its end. Each arm is made
// upright, with all that is on it, and then bent over the ground towards the other.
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

/** How the arms lie: the radius of the bend, the ground below its middle, and each arm's height. */
export function armsOf(d: Design): { bend: number; ground: number; high: [number, number] } {
  const bend = wide(d) + d.armGap / 2;
  // What lies down is the side that is away from the other arm.
  const s = surface({ ...d, halved: true });
  const reach = (a: number) => s.base(a, 0) * Math.sin(TURN * s.turned(a, 0));
  const tube = Math.max(...Array.from({ length: 360 }, (_, i) => reach(i / 360)));
  const ground = -(bend + tube) + FOOT * tube;
  const least = STRAIGHT - ground;
  const high = Math.max(least, d.height);
  return { bend, ground, high: [high, Math.max(least, d.armLow * high)] };
}

/** One of the arms as it is before it is bent: a pot without a floor, as high as it is long. */
export function armOf(d: Design, which: 0 | 1 = 0): Design {
  const { bend, ground, high } = armsOf(d);
  const long = (h: number) => (Math.PI / 2) * bend + h + ground;
  const own = long(high[which]);
  // What is repeated upwards is as high on both, and what rises or turns does so as fast.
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
  const { bend, ground } = armsOf(d);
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
  const bent = (m: Manifold, which: 0 | 1, hollow = false): Manifold => {
    const out = m.refineToLength(FINE).warp((p) => {
      const along = p[2] - OVER;
      const turn = Math.min(Math.PI / 2, Math.max(0, along / bend));
      const beyond = along < 0 ? along : along - turn * bend;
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
        (bend + x) * s + (along < 0 ? beyond : 0),
        y,
        -(bend + x) * c + (along < 0 ? 0 : beyond),
      ];
    });
    return which === 0 ? out : out.mirror([1, 0, 0]);
  };

  const wholes: Manifold[] = [];
  const rooms: Manifold[] = [];
  const pots: Manifold[] = [];
  const zones: Arms["zones"] = [];
  const marks: Arms["marks"] = [];
  let lowest = Infinity;
  for (const which of [0, 1] as const) {
    const arm = armOf(d, which);
    const made = shell(arm, step);
    if (!made.apart) continue;
    const hollow = solid(made.apart.hollow);
    const full = solid(shell(arm, step, step, true));
    lowest = Math.min(lowest, made.top - OVER - (Math.PI / 2) * bend);
    let pot = full.subtract(hollow);
    if (d.bands > 0)
      attempt(() => {
        pot = pot.subtract(grooved(kernel, arm, step));
      });
    const own: Arms["marks"] = [];
    // They are on the higher arm.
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
    marks.push(...own.map((m) => ({ ...m, solid: bent(m.solid, which) })));
    const cut = cutUp(kernel, arm, pot, step);
    // Bent with its colours and cut once more at the end: bent by itself, each of them would leave
    // gaps of up to 0.1 mm beside the others.
    if (cut.pot.volume() >= 1)
      pots.push(bent(Manifold.union([pot, ...own.map((m) => m.solid)]), which));
    for (const { name, solid, turn } of cut.own) {
      const one = bent(solid, which);
      const same = zones.find((z) => z.name === name && z.turn === turn);
      if (same) same.solid = same.solid.add(one);
      else zones.push({ name, solid: one, turn });
    }
    const wide = shell({ ...arm, wall: arm.wall - Math.min(INTO, arm.wall / 4) }, step).apart;
    wholes.push(bent((wide ? solid(wide.hollow) : hollow).intersect(full), which));
    rooms.push(bent(hollow, which, true));
  }
  const onGround = (m: Manifold) => m.trimByPlane([0, 0, 1], ground);
  const room = Manifold.union(rooms).trimByPlane([0, 0, 1], ground + d.floor);
  // The floor, and what the steeper ceiling takes of the hollow.
  const more = Manifold.union(wholes).subtract(room).trimByPlane([0, 0, -1], 0);
  const filled = room.trimByPlane([0, 0, -1], -lowest);
  const own = [...zones, ...marks];
  // Made simpler before the others are cut out, or it would reach into them again.
  let pot = Manifold.union([...pots, more]).simplify(0.01);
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
