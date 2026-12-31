// How much the parts take to print, roughly.
import { measured, printedVolume } from "../kit/print/estimate.ts";
import type { Triangles } from "../kit/print/stl.ts";
import type { Part } from "./build.ts";
import type { Design } from "./design.ts";

/** Vase mode lays one line around, and a floor of some layers, in mm. */
const LINE = 0.45;
const VASE_FLOOR = 1;

/** A filled solid that the slicer prints as one thin wall, open at the top, in mm³. */
export function asVase({ positions: p, triangles: t }: Triangles): number {
  let top = -Infinity;
  for (let i = 2; i < p.length; i += 3) top = Math.max(top, p[i] ?? 0);
  let laid = 0;
  for (let i = 0; i < t.length; i += 3) {
    const at = (corner: number, axis: number) => p[3 * (t[i + corner] ?? 0) + axis] ?? 0;
    const side = (corner: number) => [0, 1, 2].map((axis) => at(corner, axis) - at(0, axis));
    const [ux = 0, uy = 0, uz = 0] = side(1);
    const [vx = 0, vy = 0, vz = 0] = side(2);
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    const flat = (z: number) => [0, 1, 2].every((corner) => Math.abs(at(corner, 2) - z) < 0.01);
    if (!flat(top)) laid += area * (flat(0) ? VASE_FLOOR : LINE);
  }
  return laid;
}

/** What is laid down for all parts, in mm³. */
export const printed = (parts: readonly Part[], { solid }: Pick<Design, "solid">): number =>
  parts.reduce((sum, part) => {
    if (solid && part.name === "pot") return sum + asVase(part);
    const { volume, surface } = measured(part);
    return sum + printedVolume(volume, surface);
  }, 0);
