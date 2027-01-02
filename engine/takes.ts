// How much the parts take to print, roughly. The numbers come from what Bambu Studio said about
// pots of this program, with the standard settings of an X1C and layers of 0.2 mm.
import {
  estimate,
  measured,
  printedVolume,
  type Estimate,
  type Material,
} from "../kit/print/estimate.ts";
import type { Triangles } from "../kit/print/stl.ts";
import type { Part } from "./build.ts";
import type { Design } from "./design.ts";

/** So many mm below every surface are full. */
export const SHELL = 0.95;
/** In vase mode: how thick the one line around counts, and the floor, in mm. */
export const LINE = 0.377;
const VASE_FLOOR = 0.6;
/** What is laid down in mm³ per second: a plain wall goes fast, a pattern brakes at every turn. */
const FLOW = { plain: 12, patterned: 8, vase: 6.5 };

/** The height of a layer that most print with, in mm. */
export const LAYER = 0.2;

/** A filled solid that the slicer prints as one thin wall, open at the top, in mm³. */
export function asVase({ positions: p, triangles: t }: Triangles, floor = VASE_FLOOR): number {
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
    if (onBed) laid += (Math.abs(z) / 2) * floor;
  }
  return laid;
}

/** What is laid down for a part, in mm³. */
export function laidFor(part: Part, d: Pick<Design, "solid" | "light">): number {
  // A lamp is open below.
  if (d.solid && part.name === "pot") return asVase(part, d.light ? 0 : undefined);
  const { volume, surface } = measured(part);
  // Infill would show as a shadow in the light, so its wall has to be full.
  if (d.light) return volume;
  return printedVolume(volume, surface, SHELL);
}

export interface Taken {
  /** What is laid down for all parts, in mm³, and how long that takes, in minutes. */
  laid: number;
  minutes: number;
}

type Look = Pick<Design, "solid" | "light" | "texture" | "twist" | "section">;
export function taken(parts: readonly Part[], d: Look): Taken {
  const plain = d.texture === "none" && d.twist === 0 && d.section !== "wavy";
  const out = { laid: 0, minutes: 0 };
  for (const part of parts) {
    // The pot and its foot have the pattern, the rest never has.
    const seen = part.name === "pot" || part.name === "side" || part.name === "tray" || part.inPot;
    const vase = d.solid && part.name === "pot";
    const laid = laidFor(part, d);
    out.laid += laid;
    out.minutes += laid / FLOW[vase ? "vase" : seen && !plain ? "patterned" : "plain"] / 60;
  }
  return out;
}

/** Each print bed is a print of its own, with its time to heat up. */
export const estimated = ({ laid, minutes }: Taken, beds: number, material: Material): Estimate =>
  estimate(laid, beds, laid / (60 * minutes), material);
