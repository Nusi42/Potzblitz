// Turns a design into a solid.
import type { Triangles } from "../kit/print/stl.ts";
import type { Design } from "./design.ts";

export interface Solid extends Triangles {
  size: [number, number, number];
}

/** A block, standing on z = 0. */
export function build({ width, depth, height }: Design): Solid {
  const positions = new Float32Array(
    [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [
      (i & 1 ? 0.5 : -0.5) * width,
      (i & 2 ? 0.5 : -0.5) * depth,
      i & 4 ? height : 0,
    ]),
  );
  const faces = [0, 2, 3, 1, 4, 5, 7, 6, 0, 1, 5, 4, 2, 6, 7, 3, 0, 4, 6, 2, 1, 3, 7, 5];
  const triangles = new Uint32Array(
    [0, 4, 8, 12, 16, 20].flatMap((f) => [0, 1, 2, 0, 2, 3].map((k) => faces[f + k] ?? 0)),
  );
  return { positions, triangles, size: [width, depth, height] };
}
