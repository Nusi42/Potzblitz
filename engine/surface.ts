// The outside of a pot as a function: how far the wall is from the middle at each angle and
// height. All that is chosen comes together here, so any outline goes with any section,
// twist, rim and pattern, and the solid made of it is always closed.
import { chance } from "./chance.ts";
import { KNOTS, type Design } from "./design.ts";
import { PATTERNS } from "./textures.ts";

export interface Surface {
  /** The angle in the world of a place, in turns; 0 is in front. */
  turned(a: number, v: number): number;
  /** Without the pattern. */
  base(a: number, v: number): number;
  outer(a: number, v: number): number;
  z(a: number, v: number): number;
}

const TURN = 2 * Math.PI;
const fract = (x: number) => x - Math.floor(x);
/** From 0 in the middle of each part to 1 at its ends. */
const away = (x: number) => Math.abs(2 * fract(x) - 1);

/** The outline between its knots, without going beyond them. */
export function outlineAt({ outline, smooth }: Design, v: number): number {
  const at = Math.min(KNOTS - 1, Math.max(0, v * (KNOTS - 1)));
  const i = Math.min(KNOTS - 2, Math.floor(at));
  const t = at - i;
  const k = (n: number) => outline[Math.min(KNOTS - 1, Math.max(0, n))] ?? 1;
  if (!smooth) return k(i) + (k(i + 1) - k(i)) * t;
  // A tangent of 0 at every high and low place keeps the curve inside.
  const slope = (n: number) => {
    const [before, after] = [k(n) - k(n - 1), k(n + 1) - k(n)];
    if (n <= 0) return after;
    if (n >= KNOTS - 1) return before;
    if (before * after <= 0) return 0;
    const most = 3 * Math.min(Math.abs(before), Math.abs(after));
    return Math.sign(before) * Math.min(most, Math.abs(before + after) / 2);
  };
  const [t2, t3] = [t * t, t * t * t];
  return (
    k(i) * (2 * t3 - 3 * t2 + 1) +
    slope(i) * (t3 - 2 * t2 + t) +
    k(i + 1) * (3 * t2 - 2 * t3) +
    slope(i + 1) * (t3 - t2)
  );
}

/** A heart's distance from its middle at 360 angles, its notch in front, at most 1. */
const HEART = (() => {
  const points = Array.from({ length: 8000 }, (_, i) => {
    const t = (TURN * i) / 8000;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 3;
    return { a: fract(Math.atan2(x, y) / TURN), r: Math.hypot(x, y) };
  });
  const most = Math.max(...points.map((p) => p.r));
  return Array.from({ length: 360 }, (_, i) => {
    const off = (p: { a: number }) => Math.abs(fract(p.a - i / 360 + 0.5) - 0.5);
    return points.reduce((best, p) => (off(p) < off(best) ? p : best)).r / most;
  });
})();
function heart(a: number): number {
  const at = fract(a) * 360;
  const i = Math.floor(at);
  const [r = 1, next = 1] = [HEART[i % 360], HEART[(i + 1) % 360]];
  return r + (next - r) * (at - i);
}

/** The section: a part of the full radius for each angle, 1 for round. */
function sectionAt({ section, sides, sharp }: Design, a: number, much: number): number {
  const s = sharp * much;
  const x = a * sides;
  switch (section) {
    case "round":
      return 1;
    case "polygon": {
      const half = Math.PI / Math.max(3, sides);
      const side = Math.cos(half) / Math.cos((away(a * Math.max(3, sides)) || 0) * half);
      return 1 - s * (1 - side);
    }
    case "star":
      return 1 - 0.45 * s * (1 - away(x));
    case "flower":
      return 1 - 0.4 * s * (1 - Math.sqrt(1 - away(x) ** 2));
    case "shell":
      return 1 - 0.35 * s * Math.sqrt(1 - away(x) ** 2);
    case "wavy":
      return 1 - 0.3 * s * (0.5 - 0.5 * Math.cos(TURN * x));
    case "gear":
      return 1 - 0.25 * s * Math.min(1, Math.max(0, 0.5 + 3 * (away(x) - 0.5)));
    case "oval":
      return 1 / Math.hypot(Math.sin(TURN * a), Math.cos(TURN * a) / (1 - 0.6 * s));
    case "heart":
      return 1 - s * (1 - heart(a));
    case "drop":
      return 1 - 0.45 * s * (1 - away(a) ** 3);
  }
}

const MORPH: Record<Design["morph"], (v: number) => number> = {
  all: () => 1,
  top: (v) => v,
  bottom: (v) => 1 - v,
  middle: (v) => Math.sin(Math.PI * v),
};

/** How much higher the rim is at an angle, 0 to 1. */
function rimAt({ rim, rimCount }: Design, a: number): number {
  const x = a * rimCount;
  switch (rim) {
    case "flat":
      return 0;
    case "waves":
      return 0.5 + 0.5 * Math.cos(TURN * x);
    case "petals":
      return Math.sqrt(1 - away(x) ** 2);
    case "zigzag":
      return 1 - away(x);
    case "battlement":
      return Math.min(1, Math.max(0, 0.5 + 6 * (0.5 - away(x))));
    case "slant":
      return 0.5 - 0.5 * Math.cos(TURN * a);
    case "ears": {
      const from = Math.min(fract(a), 1 - fract(a));
      return Math.max(0, 1 - Math.abs(from - 0.13) / 0.07);
    }
  }
}

/** The distance along a ray to flat triangles between corners that lie on `base`. */
function faces(d: Design, base: Surface["base"], turned: Surface["turned"]) {
  const { count, rows, height, depth, seed, texture } = d;
  const loose = texture === "facets";
  const corner = (i: number, j: number): [number, number, number] => {
    const n = ((i % count) + count) % count;
    const inside = j > 0 && j < rows;
    const move = (k: number) => (loose ? 0.55 * (chance(n, j, seed + k) - 0.5) : 0);
    const a = (i + (((j % 2) + 2) % 2) / 2 + move(1)) / count;
    const v = Math.min(1, Math.max(0, (j + (inside ? move(2) : 0)) / rows));
    const out = loose ? depth * chance(n, j, seed) : j % 2 ? depth : 0;
    const w = TURN * turned(a, v);
    const r = base(a, v) + out;
    return [r * Math.sin(w), -r * Math.cos(w), v * height];
  };
  const kept = new Map<number, [number, number, number]>();
  const at = (i: number, j: number) => {
    const key = (i + 4) * 4096 + j;
    let p = kept.get(key);
    if (!p) kept.set(key, (p = corner(i, j)));
    return p;
  };
  return (a: number, v: number): number => {
    const w = TURN * turned(a, v);
    const ray = [Math.sin(w), -Math.cos(w)] as const;
    const z = v * height;
    // Of the triangles around the place, the one that the ray goes through.
    const row = Math.min(rows - 1, Math.floor(v * rows));
    let [best, off] = [base(a, v), Infinity];
    for (let j = Math.max(0, row - 1); j <= Math.min(rows - 1, row + 1); j++) {
      const odd = j % 2 === 1;
      const column = Math.floor(a * count);
      for (let i = column - 2; i <= column + 2; i++)
        for (const [p, q, s] of odd
          ? ([
              [at(i, j), at(i + 1, j), at(i + 1, j + 1)],
              [at(i, j), at(i + 1, j + 1), at(i, j + 1)],
            ] as const)
          : ([
              [at(i, j), at(i + 1, j), at(i, j + 1)],
              [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
            ] as const)) {
          const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
          const t = [s[0] - p[0], s[1] - p[1], s[2] - p[2]] as const;
          const n = [
            u[1] * t[2] - u[2] * t[1],
            u[2] * t[0] - u[0] * t[2],
            u[0] * t[1] - u[1] * t[0],
          ] as const;
          const along = n[0] * ray[0] + n[1] * ray[1];
          if (Math.abs(along) < 1e-9) continue;
          const r = (n[0] * p[0] + n[1] * p[1] + n[2] * (p[2] - z)) / along;
          if (r <= 0) continue;
          const h = [r * ray[0] - p[0], r * ray[1] - p[1], z - p[2]] as const;
          const dot = (x: typeof u, y: typeof u) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
          const [uu, ut, tt, hu, ht] = [dot(u, u), dot(u, t), dot(t, t), dot(h, u), dot(h, t)];
          const by = uu * tt - ut * ut;
          const b = (tt * hu - ut * ht) / by;
          const c = (uu * ht - ut * hu) / by;
          const outside = Math.max(-b, -c, b + c - 1);
          if (outside < off) [best, off] = [r, outside];
        }
    }
    return best;
  };
}

export function surface(d: Design): Surface {
  const radius = d.diameter / 2;
  // A face looks to the front, whatever is turned.
  const turned = (a: number, v: number) => a + (d.twist / 360) * v;
  /** On the wall the back is flat, so that it hangs close. */
  const flat = (r: number, a: number, v: number) => {
    if (d.use !== "wall") return r;
    const behind = -Math.cos(TURN * turned(a, v));
    return behind > 0 ? Math.min(r, (0.3 * radius) / behind) : r;
  };
  const morph = MORPH[d.morph];
  const free = (a: number, v: number) => radius * outlineAt(d, v) * sectionAt(d, a, morph(v));
  const base = (a: number, v: number) => flat(free(a, v), a, v);
  const pattern = PATTERNS[d.texture];
  const cut = d.texture === "facets" || d.texture === "gem" ? faces(d, free, turned) : undefined;
  // The pattern fades at the foot and at the rim, so both print cleanly.
  // Above a plain foot it comes out by 45°, which prints without supports.
  const plain = (v: number) =>
    d.plain > 0 ? Math.max(0, ((v - d.plain) * d.height) / Math.max(1, d.depth)) : 1;
  const fade = (v: number) => Math.min(1, (v * d.height) / 2, ((1 - v) * d.height) / 2, plain(v));
  const faceted = (a: number, v: number) => {
    const much = Math.min(1, plain(v));
    const r = free(a, v);
    return much > 0 && cut ? r + (cut(a, v) - r) * much : r;
  };
  return {
    turned,
    base,
    outer: (a, v) =>
      flat(cut ? faceted(a, v) : free(a, v) + d.depth * pattern(fract(a), v, d) * fade(v), a, v),
    z: (a, v) => v * d.height + rimAt(d, a) * d.rimHeight * v ** 3,
  };
}
