// Small pictures of solids without a graphics card: for the catalogue, and for looking at
// all of it at once.
import { areaVector, type Triangles } from "../kit/print/stl.ts";

/** The side of a small picture in pixels: about three times what it is shown at, so that it is smooth. */
export const THUMB = 224;

/** Several solids as one, and for each triangle which of them it is of. */
function together(all: readonly Triangles[]): Triangles & { of: Uint8Array } {
  const sum = (of: (m: Triangles) => number) => all.reduce((n, m) => n + of(m), 0);
  const positions = new Float32Array(sum((m) => m.positions.length));
  const triangles = new Uint32Array(sum((m) => m.triangles.length));
  const of = new Uint8Array(triangles.length / 3);
  let [p, t] = [0, 0];
  all.forEach((m, k) => {
    positions.set(m.positions, p);
    triangles.set(
      m.triangles.map((n) => n + p / 3),
      t,
    );
    of.fill(k, t / 3, (t + m.triangles.length) / 3);
    p += m.positions.length;
    t += m.triangles.length;
  });
  return { positions, triangles, of };
}

export interface Picture {
  /** How bright each pixel is, 1 to 255 from the top left; 0 where nothing is. */
  light: Uint8Array;
  /** Which of the solids is seen there. */
  which: Uint8Array;
}

/** `of` tells what is seen at a place, where that is not which of the solids it is. */
export function thumb(
  all: readonly Triangles[],
  side: number,
  tilt = 0.35,
  of?: (x: number, y: number, z: number) => number,
): Picture {
  const m = together(all);
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const n = m.positions.length / 3;
  const seen = new Float32Array(3 * n);
  const [low, high] = [
    [Infinity, Infinity],
    [-Infinity, -Infinity],
  ] as [number[], number[]];
  for (let i = 0; i < n; i++) {
    const [x = 0, y = 0, z = 0] = m.positions.subarray(3 * i, 3 * i + 3);
    // Across, up, and towards whoever looks from the front.
    const p = [x, z * c + y * s, z * s - y * c];
    seen.set(p, 3 * i);
    for (const k of [0, 1]) {
      low[k] = Math.min(low[k] ?? 0, p[k] ?? 0);
      high[k] = Math.max(high[k] ?? 0, p[k] ?? 0);
    }
  }
  const [x0 = 0, y0 = 0] = low;
  const [x1 = 0, y1 = 0] = high;
  const scale = (side - 4) / Math.max(x1 - x0, y1 - y0);
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const at = (i: number): [number, number, number] => [
    side / 2 + ((seen[3 * i] ?? 0) - mx) * scale,
    side / 2 - ((seen[3 * i + 1] ?? 0) - my) * scale,
    seen[3 * i + 2] ?? 0,
  ];
  const near = new Float32Array(side * side).fill(-Infinity);
  const out = new Uint8Array(side * side);
  const which = new Uint8Array(side * side);
  for (let t = 0; t < m.triangles.length; t += 3) {
    const [a, b, d] = [0, 1, 2].map((k) => at(m.triangles[t + k] ?? 0)) as [
      [number, number, number],
      [number, number, number],
      [number, number, number],
    ];
    const twice = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
    // Those that look away are behind others.
    if (twice >= 0) continue;
    const [nx, ny, nz] = areaVector(m, t);
    const long = Math.hypot(nx, ny, nz) || 1;
    const light = Math.max(0, (-0.55 * nx - 0.5 * ny + 0.67 * nz) / long);
    const shade = Math.round(40 + 210 * Math.min(1, light));
    const xs = [a[0], b[0], d[0]];
    const ys = [a[1], b[1], d[1]];
    for (
      let y = Math.max(0, Math.floor(Math.min(...ys)));
      y <= Math.min(side - 1, Math.max(...ys));
      y++
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(...xs)));
        x <= Math.min(side - 1, Math.max(...xs));
        x++
      ) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((px - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (py - a[1])) / twice;
        const v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / twice;
        if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
        const z = a[2] + u * (b[2] - a[2]) + v * (d[2] - a[2]);
        const i = y * side + x;
        if (z > (near[i] ?? 0)) {
          near[i] = z;
          out[i] = shade;
          which[i] = m.of[t / 3] ?? 0;
        }
      }
  }
  if (of)
    for (let i = 0; i < out.length; i++) {
      if (out[i] === 0) continue;
      const up = (side / 2 - Math.floor(i / side) - 0.5) / scale + my;
      const [to, across] = [near[i] ?? 0, ((i % side) + 0.5 - side / 2) / scale + mx];
      which[i] = of(across, up * s - to * c, up * c + to * s);
    }
  return { light: out, which };
}

/** The middle of the upper half of a picture, `side` wide: a look at the rim from close by. */
export function rimOf(light: Uint8Array, side: number): Uint8Array {
  const out = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) {
    const from = y * 2 * side + side / 2;
    out.set(light.subarray(from, from + side), y * side);
  }
  return out;
}
