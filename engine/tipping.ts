// How far a pot that stands can be tilted before it falls over.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";

/** What tips over before it is tilted by so many degrees is told. */
export const TIPSY = 10;
/** What is this close to the ground stands on it, in mm. */
const TOUCH = 0.3;
/** Wet soil or water weighs about so much of what filament does. */
const FILLED = 0.9;

/** Its volume and, times that, where its middle is. */
function moment(m: Manifold): [v: number, x: number, y: number, z: number] {
  const { vertProperties: p, triVerts: t, numProp: n } = m.getMesh();
  const sum: [number, number, number, number] = [0, 0, 0, 0];
  const at = (i: number) => {
    const k = (t[i] ?? 0) * n;
    return [p[k] ?? 0, p[k + 1] ?? 0, p[k + 2] ?? 0] as const;
  };
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
    const v =
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
    sum[0] += v;
    for (const k of [0, 1, 2] as const)
      sum[k + 1] = (sum[k + 1] ?? 0) + (v * (a[k] + b[k] + c[k])) / 4;
  }
  return sum;
}

/** In degrees, empty or filled, whichever falls sooner; without what grows in it. */
export function tipsAt(kernel: Kernel, parts: readonly Manifold[], content?: Manifold): number {
  const low = Math.min(...parts.map((p) => p.boundingBox().min[2]));
  const foot = kernel.CrossSection.union(parts.map((p) => p.slice(low + TOUCH))).hull();
  const ring = foot.toPolygons()[0] ?? [];
  const tilt = ([v, mx, my, mz]: readonly number[] & {
    0: number;
    1: number;
    2: number;
    3: number;
  }) => {
    let away = Infinity;
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length] ?? a;
      const [x, y] = [b[0] - a[0], b[1] - a[1]];
      const long = Math.hypot(x, y);
      if (long > 1e-6) away = Math.min(away, (x * (my / v - a[1]) - y * (mx / v - a[0])) / long);
    }
    return (Math.atan2(away, mz / v - low) * 180) / Math.PI;
  };
  const sum = [0, 0, 0, 0] as [number, number, number, number];
  for (const part of parts) for (const [k, n] of moment(part).entries()) sum[k] = (sum[k] ?? 0) + n;
  const empty = tilt(sum);
  if (!content || content.isEmpty()) return empty;
  for (const [k, n] of moment(content).entries()) sum[k] = (sum[k] ?? 0) + FILLED * n;
  return Math.min(empty, tilt(sum));
}
