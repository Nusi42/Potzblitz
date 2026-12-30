// What the engine's tests share.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { ManifoldToplevel as Kernel } from "manifold-3d";
import { loadKernel } from "../kit/print/kernel.ts";
import type { Triangles } from "../kit/print/stl.ts";
import type { Part } from "./build.ts";

const wasm = new Uint8Array(
  readFileSync(fileURLToPath(import.meta.resolve("manifold-3d/manifold.wasm"))),
);
export const freshKernel = () => loadKernel(wasm);

export const solidOf = (k: Kernel, m: Triangles) =>
  new k.Manifold(new k.Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.triangles }));

/** A part where it is when all are put together. */
export function fitted(p: Part): Triangles {
  if ("positions" in p.fits) return p.fits;
  const by = p.fits;
  return { ...p, positions: p.positions.map((v, i) => v + (by[i % 3] ?? 0)) };
}
