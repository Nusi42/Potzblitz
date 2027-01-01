// Bodies from rings of corners that lie one above the other.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";

type Corner = readonly [x: number, y: number, z: number];
type Rings = readonly (readonly Corner[])[];

/** The wall between rings of `n` corners each. */
function walls(n: number, rings: number): number[] {
  const triangles: number[] = [];
  for (let j = 1; j < rings; j++)
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const [a, b] = [(j - 1) * n, j * n];
      triangles.push(a + i, a + k, b + k, a + i, b + k, b + i);
    }
  return triangles;
}
const bodyOf = ({ Manifold, Mesh }: Kernel, at: number[], triangles: number[]): Manifold =>
  new Manifold(
    new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(at),
      triVerts: new Uint32Array(triangles),
    }),
  );

/** Rings around the middle, closed at both ends towards it. */
export const stacked = (kernel: Kernel, rings: Rings): Manifold =>
  allStacked(kernel, [{ rings, x: 0, y: 0 }]);

/** Several of them in one body, each around a place of its own; they must not touch. */
export function allStacked(
  kernel: Kernel,
  all: readonly { rings: Rings; x: number; y: number }[],
): Manifold {
  const [at, triangles]: [number[], number[]] = [[], []];
  for (const { rings, x, y } of all) {
    const from = at.length / 3;
    const one = stack(rings);
    for (let i = 0; i < one.at.length; i += 3)
      at.push((one.at[i] ?? 0) + x, (one.at[i + 1] ?? 0) + y, one.at[i + 2] ?? 0);
    for (const k of one.triangles) triangles.push(from + k);
  }
  return bodyOf(kernel, at, triangles);
}
function stack(rings: Rings): { at: number[]; triangles: number[] } {
  const n = rings[0]?.length ?? 0;
  const middle = (ring: Rings[number] = []) => [0, 0, ring.reduce((sum, p) => sum + p[2], 0) / n];
  const at = [...rings.flat(2), ...middle(rings[0]), ...middle(rings.at(-1))];
  const [low, high] = [n * rings.length, n * rings.length + 1];
  const top = n * (rings.length - 1);
  const triangles = walls(n, rings.length);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    triangles.push(low, k, i, high, top + i, top + k);
  }
  return { at, triangles };
}

/** Rings of an outer and an inner arc with `m` corners each, closed at both ends. */
export function prism(kernel: Kernel, rings: Rings, m: number): Manifold {
  const n = 2 * m;
  const top = n * (rings.length - 1);
  const triangles = walls(n, rings.length);
  for (let i = 0; i < m - 1; i++) {
    const [p, q, r, t] = [i, i + 1, n - 2 - i, n - 1 - i];
    triangles.push(p, r, q, p, t, r, top + p, top + q, top + r, top + p, top + r, top + t);
  }
  return bodyOf(kernel, rings.flat(2), triangles);
}
