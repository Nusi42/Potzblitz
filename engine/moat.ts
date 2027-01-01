// A cup around the foot of a pot, in one piece with it: what drains out of the pot stands in it
// and is drawn up again, and the cup is where to pour water in from below.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Triangles } from "../kit/print/stl.ts";
import { DEFAULTS, KNOTS, NARROWEST, onFeet, onLegs, type Design } from "./design.ts";
import { legs, littleFeet } from "./extras.ts";
import { shell } from "./shell.ts";
import { FLAT_BACK, surface } from "./surface.ts";
import { TURN } from "./turn.ts";

/** Its height in mm. */
export const moatHigh = (d: Pick<Design, "moatHigh" | "height">): number =>
  Math.max(10, d.moatHigh * d.height);
/** Between the pot and the cup: wide enough to pour and to wipe. */
const room = (d: Design): number => Math.max(5, 0.045 * d.diameter);
/** How far its lip is outside of what drips from the widest place above it. */
const LIP = 1;
/** It leans out by less than 45°, if the pot itself does. */
const LEAN = 0.85;

/** The cup as a pot of its own, as wide at each height as the pot inside takes. */
function cupOf(d: Design, floor: number): Design {
  const s = surface(d);
  const wall = Math.max(1.6, d.wall);
  const more = floor - d.floor;
  const high = moatHigh(d) + more;
  const like: Design = {
    ...DEFAULTS,
    section: d.twist === 0 && ["polygon", "oval", "box"].includes(d.section) ? d.section : "round",
    ...{ sides: d.sides, sharp: d.morph === "all" ? d.sharp : 0, diameter: 2 },
    outline: Array.from({ length: KNOTS }, () => 1),
    ...{ wall, floor, height: high },
  };
  const shape = surface(like);
  const all = Array.from({ length: 360 }, (_, i) => i / 360);
  // Across a slanted side there is less than along the ray.
  const thick = 1.15 * wall;
  /** How wide it has to be for a pot with so much room around it at a height. */
  const need = (z: number, free: number) => {
    const v = Math.min(1, Math.max(0, z / d.height));
    return Math.max(
      ...all.map(
        (a) => (s.outer(a, v) + free + thick) / shape.base(shape.back(s.turned(a, v), 0), 0),
      ),
    );
  };
  const low = need(0, room(d));
  let lip = low;
  for (let i = 0; i <= 60; i++) lip = Math.max(lip, need((i / 60) * d.height, LIP));
  lip = Math.min(lip, low + LEAN * high);
  const step = high / (KNOTS - 1);
  let least = 0;
  const wide = Array.from({ length: KNOTS }, (_, k) => {
    for (const by of [-0.5, 0, 0.5, 1])
      least = Math.max(least, need((k + by) * step - more, 0.8 * room(d)));
    return Math.max(least, low + ((lip - low) * k) / (KNOTS - 1));
  });
  const most = Math.max(...wide);
  return { ...like, diameter: 2 * most, outline: wide.map((r) => Math.max(NARROWEST, r / most)) };
}

export interface Moat {
  /** What is around the pot, its floor below the one of the pot where that is thicker. */
  cup: Manifold;
  /** What lets water through the pot's wall, just above its floor. */
  drains: Manifold;
  /** Up to here the wall has them, in mm. */
  top: number;
  /** What stands in it up to its lip, outside of the pot, in ml. */
  water: number;
  /** Legs that go into its floor, to print and in place. */
  legs?: { legs: Manifold; fitted: Manifold };
}

/** What legs go into, below the floor of the pot, in mm. */
const PLATE = 6;
/** `full` is the pot without its hollow. */
export function moat(kernel: Kernel, d: Design, full: Manifold, step: number): Moat | undefined {
  const { Manifold } = kernel;
  const solid = (m: Triangles) =>
    new Manifold(
      new kernel.Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.triangles }),
    );
  const down = onLegs(d) ? -PLATE : 0;
  const cup = cupOf(d, d.floor - down);
  const { apart } = shell(cup, Math.max(1.2, step));
  if (!apart) return undefined;
  let filled = solid(shell({ ...cup, solid: true }, Math.max(1.2, step)));
  let hollow = solid(apart.hollow);
  if (d.use === "wall") {
    // Flat behind like the pot, and closed beside it.
    const back = (FLAT_BACK * d.diameter) / 2;
    filled = filled.trimByPlane([0, -1, 0], -back);
    hollow = hollow.trimByPlane([0, -1, 0], -(back - cup.wall));
  }
  const s = surface(cup);
  const foot = (a: number) => s.base(a, 0.05);
  let body = filled.subtract(hollow);
  if (onFeet(d)) {
    const { min, max } = filled.boundingBox();
    const to = 1 - 1 / Math.max(max[0] - min[0], max[1] - min[1]);
    body = body.add(
      littleFeet(kernel, d, foot)
        .subtract(filled.scale([to, to, 1]))
        .subtract(hollow),
    );
  }
  const four = onLegs(d) ? legs(kernel, d, (a) => s.base(a, 0)) : undefined;
  if (four) body = body.subtract(four.sockets);
  const brim = cup.height;
  const inside = hollow.trimByPlane([0, 0, -1], -brim).volume();
  const pot = full
    .trimByPlane([0, 0, 1], d.floor)
    .trimByPlane([0, 0, -1], -(brim + down))
    .volume();
  // Openings with a roof, which print without supports.
  const around = TURN * surface(d).base(0, 0);
  const n = Math.min(16, Math.max(4, Math.round(around / 24)));
  const wide = Math.min(5, around / n / 3);
  const high = Math.min(8, 0.6 * moatHigh(d));
  const slot = new kernel.CrossSection([
    [
      [-wide / 2, 0],
      [wide / 2, 0],
      [wide / 2, high - wide / 2],
      [0, high],
      [-wide / 2, high - wide / 2],
    ],
  ])
    .extrude(d.diameter)
    .rotate([90, 0, 0])
    .translate([0, 0, d.floor]);
  const turns = Array.from({ length: n }, (_, i) => (i + 0.5) / n)
    // Behind a flat back there is no cup.
    .filter((a) => d.use !== "wall" || Math.cos(TURN * a) > 0.1);
  return {
    cup: body.translate([0, 0, down]).subtract(full),
    drains: Manifold.union(turns.map((a) => slot.rotate([0, 0, 360 * a]))),
    top: d.floor + high,
    water: Math.max(0, inside - pot) / 1000,
    ...(four && {
      legs: { legs: four.legs, fitted: four.fitted.translate([0, 0, down - d.legHeight]) },
    }),
  };
}
