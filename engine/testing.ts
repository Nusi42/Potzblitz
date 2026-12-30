// What the engine's tests share.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { ManifoldToplevel as Kernel } from "manifold-3d";
import { loadKernel } from "../kit/print/kernel.ts";
import type { Triangles } from "../kit/print/stl.ts";

const wasm = new Uint8Array(
  readFileSync(fileURLToPath(import.meta.resolve("manifold-3d/manifold.wasm"))),
);
export const freshKernel = () => loadKernel(wasm);

export const solidOf = (k: Kernel, m: Triangles) =>
  new k.Manifold(new k.Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.triangles }));
