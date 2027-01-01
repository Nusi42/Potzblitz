// Arches from the rim down into the wall, through which the pot that stands inside is seen.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { hasReservoir, type Design } from "./design.ts";
import { standsOut, surface } from "./surface.ts";
import { TURN } from "./turn.ts";

/** Lower is no arch, in mm. */
const LEAST = 15;
/** Up to where the wall stays as it is, in mm: above the water, or `shut`. */
export const archClosed = (d: Design, shut: number): number =>
  (hasReservoir(d) ? d.floor + d.reservoir : shut) + 4;
/** The height of their lower ends, above what has to stay closed. */
export const archLow = (d: Design, closed: number): number =>
  Math.max(closed, (1 - d.archDeep) * d.height);

/** What to cut out of the wall; undefined where there is no room. */
export function arches(kernel: Kernel, d: Design, closed: number): Manifold | undefined {
  const low = archLow(d, closed);
  if (d.height - low < LEAST) return undefined;
  const s = surface(d);
  const flat = TURN * d.diameter;
  const half = (d.archWide * flat) / d.arches / 2;
  // Its lower end is half a circle on the wall, or flatter where there is no room for one.
  const real = (half / flat) * TURN * s.base(0, low / d.height);
  const round = Math.min(real, 0.7 * (d.height - low));
  const over = d.height + d.rimHeight + 10;
  const shape = [
    ...Array.from({ length: 33 }, (_, i) => {
      const w = Math.PI + (Math.PI * i) / 32;
      return [half * Math.cos(w), low + round * (1 + Math.sin(w))] as [number, number];
    }),
    [half, over] as [number, number],
    [-half, over] as [number, number],
  ];
  const beyond = standsOut(d) + 2;
  const all = Array.from({ length: d.arches }, (_, i) =>
    shape.map(([x, z]): [number, number] => [x + (i * flat) / d.arches, z]),
  );
  return new kernel.CrossSection(all)
    .extrude(1)
    .refineToLength(4)
    .warp((p) => {
      const [a, v] = [p[0] / flat, Math.min(1, Math.max(0, p[1] / d.height))];
      const base = s.base(a, v);
      const r = p[2] < 0.5 ? 0.45 * base : base + beyond;
      const w = TURN * s.turned(a, v);
      const z = s.z(a, v) + Math.max(0, p[1] - d.height);
      [p[0], p[1], p[2]] = [r * Math.sin(w), -r * Math.cos(w), z];
    });
}
