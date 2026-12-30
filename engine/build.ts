// Turns a design into the parts to print: the pot, and what its watering needs.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Pixels } from "../kit/print/picture.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { DEFAULTS, type Design } from "./design.ts";
import { marked } from "./marks.ts";
import { shell, type Shell } from "./shell.ts";

export type PartName =
  "pot" | "picture" | "text" | "saucer" | "insert" | "stand" | "cup" | "dipstick";
export interface Part extends Triangles {
  name: PartName;
  size: [number, number, number];
  /** Of a coloured picture. */
  colour?: string;
  /** It lies in the pot, in the place it has there. */
  inPot: boolean;
}
export interface Built {
  /** Each as it is printed, its middle at 0, 0. */
  parts: Part[];
  /** What the pot holds up to its rim, and its reservoir, in ml. */
  holds: number;
  water: number;
  /** The part of the outside that leans out too far to print well. */
  steep: number;
  /** What could not be made, and why. */
  problems: string[];
}

/** Room between parts that go into each other, on every side. */
const PLAY = 0.4;
/** The insert: its wall, its floor, and how far its rim stays below the pot's. */
const INSERT = { wall: 1.6, floor: 2, below: 3 };
/** The tube to fill in water, which the dipstick stands in: its radius outside and inside. */
const TUBE = { out: 8, in: 6.6 };
/** The hole that a cup of soil hangs in, or the cords. */
const CUP = { least: 5, most: 14, wall: 1.4, brim: 3 };
const LEAST_INSERT = CUP.least + 2 * TUBE.out + 7;

const sides = (r: number) => Math.max(24, Math.min(128, Math.ceil(r * 3)));

/** `pixels` are those of the design's picture, if it has one. */
export function build(kernel: Kernel, d: Design, step: number, pixels?: Pixels): Built {
  const { Manifold } = kernel;
  const tube = (r: number, height: number, x = 0, y = 0, z = 0) =>
    Manifold.cylinder(height, r, r, sides(r)).translate([x, y, z]);
  const made = shell(d, step);
  let pot = new Manifold(
    new kernel.Mesh({ numProp: 3, vertProperties: made.positions, triVerts: made.triangles }),
  );
  const parts: Part[] = [];
  let place: readonly [number, number, number] = [0, 0, 0];
  const add = (name: PartName, solid: Manifold, inPot = false, colour?: string) => {
    const { min, max } = solid.boundingBox();
    const size = [0, 1, 2].map((k) => (max[k] ?? 0) - (min[k] ?? 0)) as Part["size"];
    // What belongs into the pot moves with it.
    if (!inPot) place = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
    const at = solid.translate([...place]).getMesh();
    parts.push({
      name,
      size,
      positions: at.vertProperties,
      triangles: at.triVerts,
      inPot,
      ...(colour === undefined ? {} : { colour }),
    });
  };
  /** A hole through the wall at the back or, `turn` turns on, elsewhere. */
  const through = (r: number, z: number, turn = 0) =>
    Manifold.cylinder(d.diameter + 60, r, r, 32)
      .rotate([-90, 0, 0])
      .translate([0, 0, z])
      .rotate([0, 0, 360 * turn]);
  const reservoir = d.water === "cup" || d.water === "cord";
  let water = 0;

  if (!d.solid) {
    if (d.water === "saucer") {
      const r = made.hollow[0]?.r ?? 0;
      const hole = Math.min(3, r / 3);
      pot = pot.subtract(tube(hole, 2 * d.floor + 2, 0, 0, -1));
      if (r > 14)
        for (let i = 0; i < 6; i++) {
          const w = (i * Math.PI) / 3;
          const [x, y] = [0.6 * r * Math.sin(w), 0.6 * r * Math.cos(w)];
          pot = pot.subtract(tube(hole, 2 * d.floor + 2, x, y, -1));
        }
    }
    if (d.use === "hang")
      for (let i = 0; i < 3; i++) pot = pot.subtract(through(2.5, made.top - 9, i / 3 + 1 / 6));
    if (d.use === "wall") {
      // A screw's head goes in below, its neck slides up.
      const z = made.top - 22;
      pot = pot.subtract(through(4.5, z));
      for (let i = 1; i <= 6; i++) pot = pot.subtract(through(2.3, z + i * 1.4));
    }
    if (reservoir) {
      water = made.holds(d.floor + d.reservoir);
      if (d.overflow) pot = pot.subtract(through(2, d.floor + d.reservoir - 2, 0.25));
    }
  }
  const problems: string[] = [];
  const marks: { name: "picture" | "text"; solid: Manifold; colour?: string }[] = [];
  for (const name of ["picture", "text"] as const)
    try {
      const done = marked(kernel, d, pot, d[name], name === "picture" ? pixels : undefined, step);
      pot = done.pot;
      // A text goes over the picture.
      if (name === "text")
        for (const m of marks) for (const o of done.own) m.solid = m.solid.subtract(o.solid);
      marks.push(...done.own.map((o) => ({ name, ...o })));
    } catch (e) {
      problems.push(e instanceof Error ? e.message : String(e));
    }
  add("pot", pot);
  for (const { name, solid, colour } of marks) if (!solid.isEmpty()) add(name, solid, true, colour);

  if (d.water === "saucer") {
    const plate = shell(
      {
        ...DEFAULTS,
        section: d.section === "polygon" || d.section === "oval" ? d.section : "round",
        sides: d.sides,
        sharp: d.morph === "top" ? 0 : d.sharp,
        diameter: 2 * foot(made, d) + 26,
        height: Math.min(30, Math.max(14, 0.14 * d.height)),
        outline: [0.9, 0.91, 0.93, 0.94, 0.95, 0.96, 0.98, 0.99, 1],
        wall: Math.max(1.6, d.wall),
        floor: d.floor,
      },
      Math.max(1.2, step),
    );
    add(
      "saucer",
      new Manifold(
        new kernel.Mesh({ numProp: 3, vertProperties: plate.positions, triVerts: plate.triangles }),
      ),
    );
  }
  const before = parts.length;
  if (reservoir && !d.solid)
    try {
      insert();
    } catch (e) {
      // The pot alone is still worth having.
      problems.push(e instanceof Error ? e.message : String(e));
      parts.length = before;
      water = 0;
    }
  return {
    parts,
    holds: d.solid ? 0 : made.holds(made.top),
    water,
    steep: made.steep,
    problems,
  };

  /** A plain pot that goes in from above and stands on a ring in the water. */
  function insert(): void {
    if (d.use === "wall") throw new Error("An insert does not fit in front of a flat back.");
    const low = d.floor + d.reservoir;
    const high = made.top - INSERT.below;
    if (high - low < 25) throw new Error("The pot is too low for this much water.");
    // It has to pass every narrower place above on its way down.
    const steps = 48;
    const wide: number[] = [];
    let least = Infinity;
    for (let i = steps; i >= 0; i--) {
      const z = low + ((high - low) * i) / steps;
      const next = made.hollow.findIndex((h) => h.z >= z);
      const [b, a] = [made.hollow[next], made.hollow[Math.max(0, next - 1)]];
      least = Math.min(least, a?.r ?? least, b?.r ?? least);
      if (i === steps) for (const h of made.hollow) if (h.z >= z) least = Math.min(least, h.r);
      wide.unshift(least - PLAY);
    }
    const bottom = wide[0] ?? 0;
    if (bottom < LEAST_INSERT) throw new Error("The opening is too narrow for an insert.");
    const point = (i: number, less: number): [number, number] => [
      (wide[i] ?? bottom) - less,
      ((high - low) * i) / steps,
    ];
    const ring = Array.from({ length: steps + 1 }, (_, i) => i);
    const turn = (outline: [number, number][]) => Manifold.revolve([outline], sides(bottom));
    const outside = turn([[0, 0], ...ring.map((i) => point(i, 0)), [0, high - low]]);
    const inside = turn([
      [0, INSERT.floor],
      [(wide[0] ?? 0) - INSERT.wall, INSERT.floor],
      ...ring.slice(3).map((i) => point(i, INSERT.wall)),
      [(wide[steps] ?? 0) - INSERT.wall, high - low + 1],
      [0, high - low + 1],
    ]);
    const back = bottom - TUBE.out - 0.5;
    const hole = Math.min(CUP.most, back - TUBE.out - CUP.brim - 1);
    let body = outside
      .subtract(inside)
      .add(tube(TUBE.out, high - low, 0, back))
      .subtract(tube(TUBE.in, high - low + 2, 0, back, -1));
    if (d.water === "cup") body = body.subtract(tube(hole, 10, 0, 0, -1));
    else for (const x of [-6, 6]) body = body.subtract(tube(2.5, 10, x, 0, -1));
    // Holes let out what was poured on the soil.
    for (let i = 0; i < 8; i++) {
      const w = ((i + 0.5) * Math.PI) / 4;
      const r = Math.max(hole + CUP.brim + 2.5, bottom - 6);
      const [x, y] = [r * Math.sin(w), r * Math.cos(w)];
      if (Math.hypot(x, y - back) > TUBE.out + 2.5) body = body.subtract(tube(1.5, 10, x, y, -1));
    }
    add("insert", body);

    // The ring stands on the pot's floor, inside of whatever narrows below.
    let room = bottom + PLAY;
    for (const h of made.hollow) if (h.z <= low) room = Math.min(room, h.r);
    const out = room - 1.5;
    if (out < hole + 5) throw new Error("The foot is too narrow for a reservoir.");
    let stand = tube(out, d.reservoir).subtract(tube(out - 2.4, d.reservoir + 2, 0, 0, -1));
    const half = Math.min(d.reservoir * 0.34, out * 0.28);
    for (let i = 0; i < 4; i++)
      stand = stand.subtract(
        Manifold.cube([half * Math.SQRT2, 2 * out + 9, half * Math.SQRT2], true)
          .rotate([0, 45, 0])
          .translate([0, 0, d.reservoir / 2])
          .rotate([0, 0, 45 * i]),
      );
    add("stand", stand);

    if (d.water === "cup") {
      // Printed on its brim: the closed end is a short bridge.
      const r = hole - PLAY;
      const long = d.reservoir + INSERT.floor - 1.5;
      let cup = tube(r + CUP.brim, 1.6)
        .add(tube(r, long + 1.6))
        .subtract(tube(r - CUP.wall, long + 1.4, 0, 0, -1));
      for (let i = 0; i < 4; i++)
        cup = cup.subtract(
          Manifold.cube([1.6, 2 * r + 4, long - 9], true)
            .translate([0, 0, 6 + (long - 9) / 2])
            .rotate([0, 0, 45 * i]),
        );
      add("cup", cup);
    }
    // Lies flat; a notch for every centimetre of water, a hole to hang it up.
    const length = made.top - d.floor + 15;
    let stick = Manifold.cube([length, 8, 2.4]);
    for (let z = 10; z <= d.reservoir + 0.1; z += 10)
      stick = stick.subtract(Manifold.cube([1, 4, 9], true).translate([z, 0, 0]));
    stick = stick.subtract(tube(1.8, 9, length - 5, 4, -1));
    add("dipstick", stick.rotate([0, 0, 90]));
  }
}

/** The widest place near the ground, which the saucer has to take. */
function foot(made: Shell, d: Design): number {
  let r = 0;
  for (let i = 0; i < made.positions.length; i += 3) {
    const [x = 0, y = 0, z = 0] = made.positions.subarray(i, i + 3);
    if (z <= Math.min(30, 0.14 * d.height)) r = Math.max(r, Math.hypot(x, y));
  }
  return r;
}
