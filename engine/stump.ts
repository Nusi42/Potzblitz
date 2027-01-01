// A piece of wood that a pot stands in: feet below, a ledge that carries the pot, and staves of
// uneven height around it. It follows whatever it carries, with its saucer.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { chance } from "./chance.ts";
import type { Design } from "./design.ts";
import { PLAY } from "./extras.ts";
import { stacked } from "./mesh.ts";
import { TURN } from "./turn.ts";

/** How thick it is, and how much of the foot lies on its ledge, in mm. */
const THICK = 5;
const LEDGE = 6;
/** What is left of it between a gap above and an arch below, in mm. */
const BAND = 8;
/** How far its grain stands out at most, in mm. */
const GRAIN = 3.5;
/** In so many directions and every so many mm of height it is measured what it carries. */
const AROUND = 360;
const EVERY = 1;

/** The direction of a place. */
const across = (x: number, y: number): number =>
  (Math.round((Math.atan2(x, -y) / TURN) * AROUND) + AROUND) % AROUND;
/** How far out what it carries reaches in each direction up to each height, from below. */
function reaches(bodies: readonly Manifold[], low: number, high: number): number[][] {
  const rows: number[][] = [];
  // Edges that stand out lie between the heights that are looked at; their corners do not.
  const corners: [row: number, w: number, r: number][] = [];
  for (const body of bodies) {
    const { vertProperties: p, numProp } = body.getMesh();
    for (let i = 0; i < p.length; i += numProp) {
      const [x = 0, y = 0, z = 0] = p.subarray(i, i + 3);
      if (z <= high + EVERY)
        corners.push([Math.floor((z - low) / EVERY), across(x, y), Math.hypot(x, y)]);
    }
  }
  const byRow = Map.groupBy(corners, ([row]) => Math.max(0, row));
  let most = new Array<number>(AROUND).fill(0);
  for (let z = low + 0.05; z <= high + EVERY; z += EVERY) {
    const row = new Array<number>(AROUND).fill(0);
    for (const [, at, r] of byRow.get(rows.length) ?? []) row[at] = Math.max(row[at] ?? 0, r);
    for (const body of bodies)
      for (const polygon of body.slice(z).toPolygons())
        for (const [i, p] of polygon.entries()) {
          const q = polygon[(i + 1) % polygon.length] ?? p;
          const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
          for (let k = 0; k < n; k++) {
            const [x, y] = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
            const at = across(x, y);
            row[at] = Math.max(row[at] ?? 0, Math.hypot(x, y));
          }
        }
    // It comes from above, so nothing may be narrower than what is below; and a little room to
    // both sides, where a corner lies between two directions.
    most = most.map((r, i) =>
      Math.max(r, ...[-2, -1, 0, 1, 2].map((k) => row[(i + k + AROUND) % AROUND] ?? 0)),
    );
    rows.push(most);
  }
  return rows;
}

/** Uneven, from 0 to 1, without a seam after `n` places around. */
function uneven(x: number, z: number, n: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(z - j)];
  const at = (p: number, q: number) => chance(((p % n) + n) % n, q, seed);
  const row = (q: number) => at(i, q) + (at(i + 1, q) - at(i, q)) * u;
  return row(j) + (row(j + 1) - row(j)) * v;
}

/** The wood for what stands there, which is where it is when all is put together. */
export function stump(
  kernel: Kernel,
  d: Design,
  bodies: readonly Manifold[],
  step: number,
): Manifold {
  const low = Math.min(...bodies.map((b) => b.boundingBox().min[2]));
  const lift = d.legHeight;
  const up = Math.max(BAND, d.stumpUp * d.height);
  const rows = reaches(bodies, low, low + up + 5);
  const last = rows.length - 1;
  /** From one ring of corners to the next, in mm. */
  const rise = Math.max(1.2, step);
  /** How far out it reaches, at a height above the ground. */
  const reach = (w: number, z: number) => {
    // That of the next ring above, as what stands out may lie between two.
    const row = rows[Math.min(last, Math.max(0, Math.ceil((z - lift + rise) / EVERY)))];
    const i = ((Math.round(w * AROUND) % AROUND) + AROUND) % AROUND;
    return (row?.[i] ?? 0) + PLAY;
  };
  const top = lift + up;
  const n = d.legCount;
  const widest = Math.max(...(rows[last] ?? [0]));
  const thick = Math.max(THICK, 0.06 * widest);
  const rough = d.stumpRough;
  /** What wood has on its outside: long ridges, and a few deep ones. */
  const grain = (w: number, z: number) => {
    const bend = 0.6 * uneven(6 * w, z / 40, 6, 3);
    const fine = uneven(72 * w + bend, z / 45, 72, 11);
    const broad = uneven(18 * w + bend, z / 70, 18, 23);
    return GRAIN * rough * (0.5 * Math.abs(2 * fine - 1) + 0.5 * broad ** 2);
  };
  /** Without leaning out farther than it can be printed. */
  const outer = (w: number, z: number) => {
    let r = 0;
    for (let over = 0; over <= 24; over += EVERY) r = Math.max(r, reach(w, z + over) - over);
    const foot = Math.max(0, 1 - z / Math.max(20, lift));
    return r + thick + 0.1 * widest * foot ** 2 + grain(w, z);
  };
  // The foot itself, which may be narrower than all that is a little higher up.
  const sole = reaches(
    bodies.map((b) => b.trimByPlane([0, 0, -1], -low - 0.1)),
    low,
    low,
  )[0];
  const foot = (w: number) => sole?.[((Math.round(w * AROUND) % AROUND) + AROUND) % AROUND] ?? 0;
  const least = Math.min(...(sole ?? [0]));
  const ledge = Math.min(LEDGE, 0.35 * least);
  const count = Math.max(AROUND, Math.ceil((TURN * widest) / step / 90) * 90);
  const ring = (z: number, radius: (w: number) => number) =>
    Array.from({ length: count }, (_, i) => {
      const [w, r] = [i / count, radius(i / count)];
      return [r * Math.sin(TURN * w), -r * Math.cos(TURN * w), z] as const;
    });
  const levels = (from: number, to: number) => {
    const n = Math.max(1, Math.ceil((to - from) / rise));
    return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  };
  const body = stacked(
    kernel,
    levels(0, top).map((z) => ring(z, (w) => outer(w, z))),
  );
  /** Below the ledge it gets wider by 45°, as far as the wood is thick enough. */
  const below = (w: number, z: number) =>
    Math.max(
      foot(w) - ledge,
      Math.min(foot(w) - ledge + (lift - z), outer(w, z) - grain(w, z) - thick - 2),
    );
  const room = stacked(kernel, [
    ...levels(-1, lift).map((z) => ring(z, (w) => below(w, Math.max(0, z)))),
    ...levels(lift, top + 1).map((z) => ring(z, (w) => reach(w, z))),
  ]);

  // Above and below it ends unevenly: gaps between the staves, and arches between the feet.
  const pitch = (TURN * widest) / n;
  const stave = (w: number) => {
    const x = w * n + 0.5;
    const i = Math.floor(x) % n;
    return { i, t: 2 * (x - Math.floor(x)) - 1 };
  };
  const arch = Math.max(0, lift - BAND);
  const upper = (w: number) => {
    // The gaps are not straight above the arches.
    const { i, t } = stave(w + ((0.16 * rough) / n) * Math.sin(TURN * (w + 0.1)) * 2);
    const tall = 1 - rough * 0.45 * chance(i, 1, 5);
    // One side of a stave is higher than the other.
    const slant = rough * 0.18 * (chance(i, 2, 5) - 0.5) * t;
    const gap = Math.min(1, Math.max(0, (1 - Math.abs(t)) * (pitch / 2) - 1) / (0.16 * pitch));
    const split = rough * 0.06 * uneven(40 * w, 0, 40, 31);
    const full = Math.min(1, Math.max(0.2, tall + slant - split));
    return lift + Math.max(0.12 * up, up * full * Math.min(1, 0.12 + 0.88 * gap ** 0.6));
  };
  const lower = (w: number) => {
    const { t } = stave(w);
    // As steep as it has to be to print without supports.
    const half = Math.min(0.42 * (pitch / 2), arch / 1.2);
    const from = (1 - Math.abs(t)) * (pitch / 2);
    return half <= 0 ? -1 : Math.max(-1, arch * (1 - from / half) - 1);
  };
  const far = 1.3 * widest + thick + GRAIN + 20;
  const near = Math.max(1, 0.3 * least);
  const edge = (z: (w: number) => number) => (r: number) =>
    Array.from({ length: count }, (_, i) => {
      const w = i / count;
      return [r * Math.sin(TURN * w), -r * Math.cos(TURN * w), z(w)] as const;
    });
  const between = stacked(kernel, [
    edge(lower)(near),
    ...[0.5, 0.75, 1].map((t) => edge(lower)(near + t * (far - near))),
    ...[1, 0.75, 0.5].map((t) => edge(upper)(near + t * (far - near))),
    edge(upper)(near),
  ]);
  const wood = body.subtract(room).intersect(between);
  // Crumbs of the grain are none of it.
  const [first] = wood.decompose().sort((a, b) => b.volume() - a.volume());
  return (first ?? wood).translate([0, 0, low - lift]);
}
