// How much the parts take to print, roughly. The numbers come from what Bambu Studio said about
// pots of this program, with the standard settings of an X1C and layers of 0.2 mm.
import { estimate, measured, printedVolume, type Estimate } from "../kit/print/estimate.ts";
import type { Triangles } from "../kit/print/stl.ts";
import type { Part } from "./build.ts";
import type { Design } from "./design.ts";

/** So many mm below every surface are full. */
const SHELL = 0.95;
/** In vase mode: how thick the one line around counts, and the floor, in mm. */
const LINE = 0.377;
const VASE_FLOOR = 0.6;
/** What is laid down in mm³ per second: a plain wall goes fast, a pattern brakes at every turn. */
const FLOW = { plain: 12, patterned: 8, vase: 6.5 };

/** A filled solid that the slicer prints as one thin wall, open at the top, in mm³. */
export function asVase({ positions: p, triangles: t }: Triangles): number {
  let laid = 0;
  for (let i = 0; i < t.length; i += 3) {
    const at = (corner: number, axis: number) => p[3 * (t[i + corner] ?? 0) + axis] ?? 0;
    const side = (corner: number) => [0, 1, 2].map((axis) => at(corner, axis) - at(0, axis));
    const [ux = 0, uy = 0, uz = 0] = side(1);
    const [vx = 0, vy = 0, vz = 0] = side(2);
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    // Where the wall leans, a line covers more of it.
    laid += (Math.hypot(x, y) / 2) * LINE;
    const onBed = [0, 1, 2].every((corner) => Math.abs(at(corner, 2)) < 0.01);
    if (onBed) laid += (Math.abs(z) / 2) * VASE_FLOOR;
  }
  return laid;
}

/** What is laid down for a part, in mm³. */
export function laidFor(part: Part, d: Pick<Design, "solid">): number {
  if (d.solid && part.name === "pot") return asVase(part);
  const { volume, surface } = measured(part);
  return printedVolume(volume, surface, SHELL);
}

export interface Taken {
  /** What is laid down for all parts, in mm³, and how long that takes, in minutes. */
  laid: number;
  minutes: number;
}

type Look = Pick<Design, "solid" | "texture" | "twist" | "section">;
export function taken(parts: readonly Part[], d: Look): Taken {
  const plain = d.texture === "none" && d.twist === 0 && d.section !== "wavy";
  const out = { laid: 0, minutes: 0 };
  for (const part of parts) {
    // The pot and its foot have the pattern, the rest never has.
    const seen = part.name === "pot" || part.name === "tray" || part.inPot;
    const vase = d.solid && part.name === "pot";
    const laid = laidFor(part, d);
    out.laid += laid;
    out.minutes += laid / FLOW[vase ? "vase" : seen && !plain ? "patterned" : "plain"] / 60;
  }
  return out;
}

/** Each print bed is a print of its own, with its time to heat up. */
export const estimated = ({ laid, minutes }: Taken, beds: number): Estimate =>
  estimate(laid, beds, laid / (60 * minutes));

/** What one change of the filament takes, as Bambu Studio said about four pots with 12 to 642. */
export const CHANGE = { grams: 0.4, minutes: 1.9 };

/** How often a printer with one nozzle changes the filament on the beds: things that lie on
 * them, each in bodies with the number of their filament. */
export function changes(
  beds: readonly (readonly (Triangles & { filament: number })[])[],
  layer: number,
): number {
  let sum = 0;
  for (const bodies of beds) {
    if (new Set(bodies.map((b) => b.filament)).size < 2) continue;
    // Which filaments each layer has, a bit for each.
    const has: number[] = [];
    for (const { positions: p, triangles: t, filament } of bodies)
      for (let i = 0; i < t.length; i += 3) {
        const z = [0, 1, 2].map((k) => p[3 * (t[i + k] ?? 0) + 2] ?? 0);
        const to = Math.max(...z) / layer - 0.5;
        // A closed body is in a layer where a triangle goes through its middle.
        for (let n = Math.max(0, Math.ceil(Math.min(...z) / layer - 0.5)); n < to; n++)
          has[n] = (has[n] ?? 0) | (1 << filament);
      }
    // It goes on with the filament it ended with, where the next layer has that.
    let last = 0;
    for (const now of has) {
      if (!now) continue;
      const all = Array.from({ length: 31 }, (_, i) => 1 << i).filter((bit) => now & bit);
      sum += all.length - (last === 0 || now & last ? 1 : 0);
      const ends = all.filter((bit) => bit !== last || all.length === 1);
      last = ends.at(-1) ?? 0;
    }
  }
  return sum;
}
