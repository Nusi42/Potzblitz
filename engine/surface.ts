// The outside of a pot as a function: how far the wall is from the middle at each angle and
// height. All that is chosen comes together here, so any outline goes with any section,
// twist, rim and pattern, and the solid made of it is always closed.
import type { Manifold } from "manifold-3d";
import { chance } from "./chance.ts";
import { bordered, covered, KNOTS, patterned, type Design } from "./design.ts";
import { faceted as isFaceted, inked, PATTERNS } from "./textures.ts";
import { fract, placeAt, TURN } from "./turn.ts";

export interface Surface {
  /** The angle in the world of a place, in turns; 0 is in front. */
  turned(a: number, v: number): number;
  /** The place at an angle in the world. */
  back(w: number, v: number): number;
  /** Without the pattern. */
  base(a: number, v: number): number;
  outer(a: number, v: number): number;
  /** How much of the pattern is there, 0 to 1, or of one of its inks. */
  much(a: number, v: number, ink?: number): number;
  /** Above 0 where the pattern may be, and below where it may not. */
  cover(a: number, v: number): number;
  z(a: number, v: number): number;
}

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

/** An uneven round, as water leaves a stone; at most 1. */
const PEBBLE = (() => {
  const at = (a: number) =>
    1 +
    0.17 * Math.cos(TURN * (a - 0.13)) +
    0.11 * Math.cos(TURN * (2 * a + 0.2)) +
    0.05 * Math.cos(TURN * (3 * a - 0.35));
  const most = Math.max(...Array.from({ length: 720 }, (_, i) => at(i / 720)));
  return (a: number) => at(a) / most;
})();

/** How much shorter one side of a box is than the other at most, as a part of that. */
const BOX = 0.62;
/** The strength of a box with as much more on its short sides as on its long ones, in mm. */
export const boxAround = (sharp: number, wide: number, more: number): number =>
  (1 - ((1 - BOX * sharp) * wide + more) / (wide + more)) / BOX;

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
    case "lens": {
      // Two arcs that meet in an edge on the left and on the right.
      const c = Math.abs(Math.cos(TURN * a));
      const out = (1 - LENS ** 2) / (2 * LENS);
      return 1 - s * (1 - (Math.sqrt((out * c) ** 2 + 1) - out * c));
    }
    case "pebble":
      return 1 - s * (1 - PEBBLE(a));
    case "box": {
      // The stronger, the longer; from a third on its corners are as they stay.
      const deep = 1 - BOX * s;
      const n = 2 + 6 * Math.min(1, 3 * s);
      const at = (x: number, y: number) => (x ** n + (y / deep) ** n) ** (-1 / n);
      // Its corners are farthest out, and are what the diameter is measured to.
      const to = (2 * n) / (n - 2 + 1e-9);
      const corner = n > 2.01 ? (1 + deep ** to) ** (1 / to) : 1;
      return at(Math.abs(Math.sin(TURN * a)), Math.abs(Math.cos(TURN * a))) / corner;
    }
  }
}

/**
 * On a long box, places that are evenly spaced along the wall instead of by their angle, so a
 * pattern is as wide on the long sides as on the short ones. From a place to its angle, and back.
 */
function spaced(d: Design): { to: (a: number) => number; from: (w: number) => number } {
  if (d.section !== "box") return { to: (a) => a, from: (w) => w };
  const n = 1440;
  const at = (i: number) => {
    const r = sectionAt(d, i / n, 1);
    return [r * Math.sin((TURN * i) / n), r * Math.cos((TURN * i) / n)] as const;
  };
  const long = [0];
  for (let i = 1; i <= n; i++) {
    const [p, q] = [at(i - 1), at(i)];
    long.push((long[i - 1] ?? 0) + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const all = long[n] ?? 1;
  const along = long.map((l) => l / all);
  return {
    from: (w) => {
      const x = fract(w) * n;
      const i = Math.min(n - 1, Math.floor(x));
      const [p = 0, q = 1] = [along[i], along[i + 1]];
      return Math.floor(w) + p + (q - p) * (x - i);
    },
    to: (a) => {
      const x = fract(a);
      let [low, high] = [0, n];
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if ((along[middle] ?? 0) <= x) low = middle;
        else high = middle;
      }
      const [p = 0, q = 1] = [along[low], along[high]];
      return Math.floor(a) + (low + (x - p) / (q - p)) / n;
    },
  };
}

/** How deep a lens is, as a part of how wide. */
const LENS = 0.55;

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
  const { rows, height, depth, seed, texture } = d;
  // Fewer make no body.
  const count = Math.max(3, d.count);
  const loose = texture === "facets";
  const corner = (i: number, j: number): [number, number, number] => {
    const n = ((i % count) + count) % count;
    const inside = j > 0 && j < rows;
    const move = (k: number) => (loose ? 0.55 * (chance(n, j, seed + k) - 0.5) : 0);
    const a = (i + (((j % 2) + 2) % 2) / 2 + move(1)) / count;
    const v = Math.min(1, Math.max(0, (j + (inside ? move(2) : 0)) / rows));
    const out = loose ? depth * chance(n, j, seed) : j % 2 ? depth : 0;
    return placeAt(turned(a, v), base(a, v) + out, v * height);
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

/** Whether the pattern lies flush in the wall, which takes a filament of its own. */
export const flush = (d: Design): boolean =>
  d.inlaid && !d.solid && d.filaments.length > 1 && d.wears.pattern >= 0 && !isFaceted(d);

/** How far a pattern stands out of the wall at most, in mm; around one that is flush the other may. */
export const standsOut = (d: Design): number =>
  patterned(d) && (!flush(d) || (d.rest !== "none" && bordered(d))) ? d.depth : 0;

/** Why a pot cannot lean: what stands in it or hangs it needs a straight one. */
export const straight = (d: Design): boolean =>
  d.use !== "stand" || d.open !== "none" || !["none", "saucer"].includes(d.water) || covered(d);

/** How far the middle is aside at a height, across and to the back, in mm. */
export function aside(d: Design, z: number): [x: number, y: number] {
  if (d.leaning === "none" || (straight(d) && !d.solid)) return [0, 0];
  const v = Math.max(0, z / d.height);
  // They all leave the foot upright, so the saucer fits, and none leans out by more than 45°.
  const by = {
    lean: v <= 1 ? v * v : 2 * v - 1,
    bow: 0.6 * Math.sin(Math.PI * Math.min(1, v)) ** 2,
    sway: 0.3 * Math.min(1, v) * Math.sin(TURN * Math.min(1, v)),
  }[d.leaning];
  const w = (TURN * d.leanTo) / 360;
  return [by * d.lean * d.height * Math.sin(w), -by * d.lean * d.height * Math.cos(w)];
}
/** Moves corners to where they are in a pot that leans. */
export function leaned(d: Design, positions: Float32Array): Float32Array {
  if (d.leaning === "none") return positions;
  const out = positions.slice();
  for (let i = 0; i < out.length; i += 3) {
    const [x, y] = aside(d, out[i + 2] ?? 0);
    out[i] = (out[i] ?? 0) + x;
    out[i + 1] = (out[i + 1] ?? 0) + y;
  }
  return out;
}

/** How much of the height the roof over a pot that is open at its side takes, at most. */
const ROOF = 0.6;
/** The outline of that roof: round, and steep enough inside to print without supports. */
export function roofAt(d: Design, v: number): number {
  const high = Math.min(ROOF, (0.6 * d.diameter * outlineAt(d, 1 - ROOF / 2)) / d.height);
  const t = (Math.min(1, v) - 1 + high) / high;
  return t <= 0 ? 1 : (1 - t * t) ** 0.62;
}

/** Where the flat back of a pot for the wall is, as a part of its radius. */
export const FLAT_BACK = 0.3;
export function surface(d: Design): Surface {
  const radius = d.diameter / 2;
  // A face looks to the front, whatever is turned.
  const { to, from } = spaced(d);
  const turned = (a: number, v: number) => to(a) + (d.twist / 360) * v;
  const back = (w: number, v: number) => from(w - (d.twist / 360) * v);
  /** On the wall the back is flat, so that it hangs close. */
  const flat = (r: number, a: number, v: number) => {
    if (d.use !== "wall") return r;
    const behind = -Math.cos(TURN * turned(a, v));
    return behind > 0 ? Math.min(r, (FLAT_BACK * radius) / behind) : r;
  };
  const morph = MORPH[d.morph];
  const roof = d.form === "side" ? (v: number) => roofAt(d, v) : () => 1;
  const free = (a: number, v: number) =>
    radius * outlineAt(d, v) * roof(v) * sectionAt(d, to(a), morph(v));
  const base = (a: number, v: number) => flat(free(a, v), a, v);
  const pattern = PATTERNS[d.texture];
  const cut = isFaceted(d) ? faces(d, free, turned) : undefined;
  // The pattern fades at the foot and at the rim, so both print cleanly.
  // Above a plain foot it comes out by 45°, which prints without supports.
  const soft = Math.max(1, d.depth);
  const middle = d.patternAround / 360;
  /** Above 0 where the pattern is, below where it is not, and how far away its border is. */
  const cover = (a: number, v: number) => {
    let much = 1;
    if (d.plain > 0 || d.plainTilt > 0) {
      const border = d.plain + d.plainTilt * (0.5 + 0.5 * Math.sin(TURN * (a - middle)));
      const above = ((v - border) * d.height) / soft;
      much = d.patternBelow ? -above : above;
    }
    if (d.patternWide < 1) {
      const off = Math.abs(a - middle - Math.round(a - middle));
      much = Math.min(much, ((d.patternWide / 2 - off) * Math.PI * d.diameter) / soft);
    }
    return much;
  };
  const other = PATTERNS[d.rest];
  const else_ = { ...d, count: d.restCount, rows: d.restRows };
  /** It goes on into the other arm where there is one. */
  const ends = (v: number) => Math.min(d.halved ? 1 : (v * d.height) / 2, ((1 - v) * d.height) / 2);
  const rest = (a: number, v: number) =>
    d.rest === "none"
      ? 0
      : other(fract(a), v, else_) * Math.min(1, ends(v), Math.max(0, -cover(a, v)));
  const fade = (a: number, v: number) => Math.max(0, Math.min(1, ends(v), cover(a, v)));
  const faceted = (a: number, v: number) => {
    const much = Math.min(1, cover(a, v));
    const r = free(a, v);
    return much > 0 && cut ? r + (cut(a, v) - r) * much : r;
  };
  const much = (a: number, v: number, ink?: number) =>
    (ink === undefined ? pattern(fract(a), v, d) : inked(d, fract(a), v, ink)) * fade(a, v);
  const out = flush(d) ? 0 : d.depth;
  return {
    turned,
    back,
    base,
    much,
    cover,
    outer: (a, v) =>
      flat(
        (cut ? faceted(a, v) : free(a, v) + (out > 0 ? out * much(a, v) : 0)) +
          d.depth * rest(a, v),
        a,
        v,
      ),
    z: (a, v) => v * d.height + rimAt(d, a) * d.rimHeight * v ** 3,
  };
}

/**
 * Bends what lies flat around the pot, `flat` mm for once around; `radius` is where each of its
 * layers comes to lie. What is higher than the pot stays so far above its rim if it `rises`.
 */
export function bentAround(
  d: Design,
  body: Manifold,
  flat: number,
  radius: (layer: number, base: number, a: number, v: number) => number,
  rises = false,
): Manifold {
  const s = surface(d);
  return body.refineToLength(4).warp((p) => {
    const [a, v] = [p[0] / flat, Math.min(1, Math.max(0, p[1] / d.height))];
    const r = radius(p[2], s.base(a, v), a, v);
    const z = s.z(a, v) + (rises ? Math.max(0, p[1] - d.height) : 0);
    [p[0], p[1], p[2]] = placeAt(s.turned(a, v), r, z);
  });
}
