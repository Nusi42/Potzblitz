// What the engine's tests share.
import { loadKernel } from "../kit/print/kernel.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { kernelFile } from "../kit/testing/solids.ts";
import type { Part } from "./build.ts";
import { inPlace } from "./files.ts";

const wasm = kernelFile();
export const freshKernel = () => loadKernel(wasm);

/** A part where it is when all are put together. */
export const fitted = (p: Part): Triangles =>
  "positions" in p.fits ? p.fits : { triangles: p.triangles, positions: inPlace(p) };
