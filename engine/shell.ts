// A closed solid from a surface: outside, rim, inside and floor in one piece.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { solidOf } from "../kit/print/kernel.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { evenly, type Design } from "./design.ts";
import { aside, surface } from "./surface.ts";
import { faceted } from "./textures.ts";
import { TURN } from "./turn.ts";

/** The hollow is never narrower than this, in mm. */
const NARROW = 1.5;
/** How much more than its thickness a leaning wall may take sideways. */
const LEAN = 2.5;
/** So many times the thickness above and below a place the wall is looked at, too. */
const STEPS = [-0.95, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 0.95];

export interface Shell extends Triangles {
  /** The least radius of the hollow at each height, going up. */
  hollow: { z: number; r: number }[];
  /** Its least radius where the rim rises above the highest of them. */
  mouth: number;
  /** What fits into the hollow up to a height, in ml. */
  holds: (z: number) => number;
  /** The lowest place of the rim. */
  top: number;
  /** The part of the outside that leans out by more than 55°. */
  steep: number;
  /**
   * The same without its hollow, closed below the rim, and the hollow, closed above it: one
   * less the other is the shell. Undefined where there is none.
   */
  apart?: { filled: Triangles; hollow: Triangles };
  /** Of a lamp, where asked for: all that is farther in than `deep`, closed above and below. */
  behind?: Triangles;
}

/**
 * `step` is the size of the triangles in mm, and `high` how high they are if not the same;
 * `full` has it made without its hollow. `deep` asks for what is `behind` the face of a lamp.
 */
export function shell(d: Design, step: number, high = step, full = d.solid, deep?: number): Shell {
  const s = surface(d);
  // Columns lie on the corners of the section or the pattern, so edges stay sharp.
  const cut = faceted(d);
  const often = cut
    ? 2 * Math.max(3, d.count)
    : d.section === "round"
      ? 1
      : 2 * Math.max(3, d.sides);
  const around = often * Math.ceil(Math.max(48, (Math.PI * d.diameter) / step) / often);
  const rows = d.texture === "none" ? 1 : d.rows;
  const up = rows * Math.ceil(Math.max(24, d.height / high) / rows);
  const from = Math.min(0.5, d.floor / d.height);
  const even = evenly(d);
  const upInside = even ? up : Math.max(12, Math.ceil(up / 2));

  const positions: number[] = [];
  const triangles: number[] = [];
  const radii: number[][] = [];
  const put = (a: number, v: number, r: number, z: number) => {
    const w = TURN * s.turned(a, v);
    positions.push(r * Math.sin(w), -r * Math.cos(w), z);
  };
  /** Joins two rings that begin at these corners; the first is the lower one, seen from outside. */
  const join = (low: number, high: number) => {
    for (let i = 0; i < around; i++) {
      const n = (i + 1) % around;
      // The shorter diagonal follows the pattern better.
      const far = (p: number, q: number) =>
        [0, 1, 2].reduce(
          (sum, k) => sum + ((positions[3 * p + k] ?? 0) - (positions[3 * q + k] ?? 0)) ** 2,
          0,
        );
      if (far(low + i, high + n) <= far(low + n, high + i))
        triangles.push(low + i, low + n, high + n, low + i, high + n, high + i);
      else triangles.push(low + i, low + n, high + i, low + n, high + n, high + i);
    }
  };
  for (let j = 0; j <= up; j++) {
    const ring: number[] = [];
    for (let i = 0; i < around; i++) {
      const [a, v] = [i / around, j / up];
      const r = Math.max(NARROW + 0.8, s.outer(a, v));
      ring.push(r);
      put(a, v, r, s.z(a, v));
    }
    radii.push(ring);
    if (j > 0) join((j - 1) * around, j * around);
  }
  let steep = 0;
  for (let j = 1; j <= up; j++) {
    const [low, high] = [aside(d, ((j - 1) / up) * d.height), aside(d, (j / up) * d.height)];
    for (let i = 0; i < around; i++) {
      const w = TURN * s.turned(i / around, j / up);
      const moved = (high[0] - low[0]) * Math.sin(w) - (high[1] - low[1]) * Math.cos(w);
      const out = moved + (radii[j]?.[i] ?? 0) - (radii[j - 1]?.[i] ?? 0);
      if (out > 1.43 * (d.height / up)) steep++;
    }
  }
  /** Closes a ring with a fan; `down` for one that is seen from below. */
  const fan = (ring: number, z: number, down: boolean) => {
    const middle = positions.length / 3;
    positions.push(0, 0, z);
    for (let i = 0; i < around; i++) {
      const n = (i + 1) % around;
      triangles.push(middle, ring + (down ? n : i), ring + (down ? i : n));
    }
  };
  // A lamp is open below, unless the slicer makes its wall.
  const tube = d.light && !full;
  if (!tube) fan(0, 0, true);

  const hollow: Shell["hollow"] = [];
  /** The inside of each column from the floor up: heights and radii by turns. */
  const columns: number[][] = Array.from({ length: around }, () => []);
  const areas: number[] = [];
  let top = Infinity;
  let mouth = Infinity;
  let apart: Shell["apart"];
  let behind: Shell["behind"];
  if (full) {
    // A rim that goes up and down is closed at its lowest place's height in the middle.
    for (let i = 0; i < around; i++) top = Math.min(top, s.z(i / around, 1));
    fan(up * around, top, false);
  } else {
    const seen = (a: number, v: number) =>
      even
        ? s.outer(a, v)
        : Math.min(s.base(a, v), cut || d.use === "wall" ? s.outer(a, v) : Infinity);
    /**
     * The hollow at one height: as far in as the wall is thick from every place of the
     * outside, not only from the one straight ahead, so corners and folds keep it too.
     */
    const inner = (v: number, wall = d.wall): number[] => {
      const h = 0.004;
      const [v0, v1] = [Math.max(0, v - h), Math.min(1, v + h)];
      const ring = Array.from({ length: around }, (_, i) => seen(i / around, v));
      const thick = ring.map((r, i) => {
        const a = i / around;
        const rise = (seen(a, v1) - seen(a, v0)) / ((v1 - v0) * d.height);
        const next = ring[(i + 1) % around] ?? r;
        const swing = ((next - (ring[(i + around - 1) % around] ?? r)) * around) / (2 * TURN * r);
        // A twist leans the wall as well.
        const turns = (swing * r * TURN * d.twist) / 360 / d.height;
        if (d.light && d.rim !== "flat") {
          // Where the rim goes up and down, so does all below it: at one height the wall runs
          // another way than along this line, and on each side of a fold another one.
          const up = (s.z(a, v1) - s.z(a, v0)) / (v1 - v0);
          const leans = (rise * d.height) / up;
          const most = [1, -1].flatMap((side) => {
            const to = side * around;
            const along = ((s.z(a + 1 / to, v) - s.z(a, v)) * to) / TURN;
            const own = (((ring[(i + side + around) % around] ?? r) - r) * to) / (TURN * r);
            return [swing, own].map(
              (by) => Math.hypot(1, by - (leans * along) / r, leans - turns) / Math.hypot(1, by),
            );
          });
          return wall * Math.min(2 * LEAN, Math.max(...most));
        }
        const lean = (rise - turns) / Math.hypot(1, swing);
        return wall * Math.min(LEAN, Math.hypot(1, lean));
      });
      if (d.light) {
        // On a box they are not evenly spaced.
        const at = ring.map((_, i) => TURN * s.turned(i / around, v));
        const free = apartFrom(ring, thick, at);
        if (even) {
          // A pattern may have steps, which no slope tells: keep away from what is above and below.
          const near = ring.map((r, i) =>
            STEPS.reduce((least, t) => {
              const beside = seen(i / around, Math.min(1, Math.max(0, v + (t * wall) / d.height)));
              return Math.min(least, beside + wall * (1 - Math.sqrt(1 - t * t)));
            }, r),
          );
          const full = ring.map(() => wall);
          apartFrom(near, full, at).forEach((r, i) => (free[i] = Math.min(free[i] ?? r, r)));
        }
        return free.map((r) => Math.max(NARROW, r));
      }
      return ring.map((r, i) => {
        // These may be halves and quarters of a column, which makes the wall a little thinner than
        // asked for. It stays like this, as saved pots give the same solid.
        let free = r;
        for (let n = -around / 4; n <= around / 4; n++) {
          const k = (i + Math.round(n) + around) % around;
          const [p, w] = [ring[k] ?? r, thick[k] ?? wall];
          const angle = (TURN * n) / around;
          const beside = p * Math.sin(angle);
          if (Math.abs(beside) < w)
            free = Math.min(free, p * Math.cos(angle) - Math.sqrt(w * w - beside * beside));
        }
        return Math.max(NARROW, free);
      });
    };
    let below = up * around;
    /** Where the corners inside begin, after those outside and the middle of the foot. */
    const inside = positions.length / 3;
    let toRim = 0;
    /** The same corners, where they are behind the face. */
    const farther: number[] = [];
    for (let j = upInside; j >= 0; j--) {
      const v = from + ((1 - from) * j) / upInside;
      const start = positions.length / 3;
      let area = 0;
      const radius = inner(v);
      const less = deep === undefined ? undefined : inner(v, deep);
      for (let i = 0; i < around; i++) {
        const a = i / around;
        const r = radius[i] ?? NARROW;
        const z = s.z(a, v);
        columns[i]?.unshift(z, r);
        area += (Math.PI * r * r) / around;
        if (j === upInside) top = Math.min(top, z);
        put(a, v, r, z);
        if (less && deep !== undefined) {
          // Always some of the wall is between the two.
          const far = Math.max(less[i] ?? r, r + (d.wall - deep) / 2) / r;
          const [x = 0, y = 0] = positions.slice(-3);
          farther.push(x * far, y * far, z);
        }
      }
      hollow.unshift({ z: v * d.height, r: Infinity });
      areas.unshift(area);
      // Going over the rim and down inside keeps the same side out.
      join(below, start);
      below = start;
      if (j === upInside) toRim = triangles.length;
    }
    if (!tube) fan(below, d.floor, false);
    // A rim that rises takes the wall below it along, so each column is looked at by itself.
    for (const column of columns) {
      for (let n = 0; n < column.length; n += 2)
        if ((column[n] ?? 0) >= d.height) mouth = Math.min(mouth, column[n + 1] ?? Infinity);
      let k = 2;
      for (const h of hollow) {
        while (k < column.length - 2 && (column[k] ?? 0) < h.z) k += 2;
        const [z0 = 0, r0 = 0, z1 = 0, r1 = 0] = column.slice(k - 2, k + 2);
        const part = z1 > z0 ? Math.min(1, Math.max(0, (h.z - z0) / (z1 - z0))) : 1;
        h.r = Math.min(h.r, r0 + (r1 - r0) * part);
      }
    }
    // The rim's inner edge, closed below for the one and above for the other.
    const edge = Array.from({ length: around }, (_, i) => [i, (i + 1) % around] as const);
    /** What these corners enclose, closed above the rim: the wall's inside from its other side. */
    const enclosed = (at: readonly number[], faces: readonly number[]): Triangles => ({
      positions: new Float32Array([...at, ...[0, 0, d.height + d.rimHeight + 20]]),
      triangles: new Uint32Array([
        ...faces.map((n) => n - inside).reverse(),
        ...edge.flatMap(([p, q]) => [at.length / 3, p, q]),
      ]),
    });
    if (tube) {
      if (deep !== undefined) {
        const foot = edge.flatMap(([p, q]) => [positions.length / 3, below + p, below + q]);
        behind = enclosed([...farther, 0, 0, -5], [...triangles.slice(toRim), ...foot]);
      }
      join(below, 0);
    } else
      apart = {
        filled: {
          positions: new Float32Array([
            ...positions.slice(0, 3 * (inside + around)),
            0,
            0,
            top - 5,
          ]),
          triangles: new Uint32Array([
            ...triangles.slice(0, toRim),
            ...edge.flatMap(([p, q]) => [inside + around, inside + p, inside + q]),
          ]),
        },
        hollow: enclosed(positions.slice(3 * inside), triangles.slice(toRim)),
      };
  }
  const holds = (z: number): number => {
    let sum = 0;
    for (let j = 1; j < hollow.length; j++) {
      const [low, high] = [hollow[j - 1]?.z ?? 0, hollow[j]?.z ?? 0];
      const part = Math.min(z, high) - low;
      if (part > 0) sum += (part * ((areas[j - 1] ?? 0) + (areas[j] ?? 0))) / 2;
    }
    return sum / 1000;
  };
  return {
    positions: new Float32Array(positions),
    triangles: new Uint32Array(triangles),
    hollow,
    mouth,
    holds,
    top,
    steep: steep / (up * around),
    ...(apart ? { apart } : {}),
    ...(behind ? { behind } : {}),
  };
}

/**
 * Where a lamp's inside follows the pattern: all that is farther in than `deep` from its real
 * face. What is cut into the wall has to leave it, or it would go through where the face lies
 * deep. Undefined where the wall is as in a pot.
 */
export function behindFace(
  kernel: Kernel,
  d: Design,
  deep: number,
  step: number,
): Manifold | undefined {
  const { behind } = evenly(d) && !d.solid ? shell(d, step, step, false, deep) : {};
  return behind && solidOf(kernel, behind);
}

/**
 * The inside of a thin wall: for each corner of a ring how far from the middle it can be, to be as
 * far from the lines between the corners outside as the wall is thick there. `at` is the angle of each.
 */
function apartFrom(
  ring: readonly number[],
  thick: readonly number[],
  at: readonly number[],
): number[] {
  const around = ring.length;
  const most = Math.max(...thick);
  // Farther aside is nothing that is close enough.
  const aside = Math.asin(Math.min(1, most / Math.min(...ring)));
  const angle = (i: number) =>
    (at[((i % around) + around) % around] ?? 0) + TURN * Math.floor(i / around);
  const least = Math.min(...ring.map((_, i) => angle(i + 1) - angle(i)));
  const reach = Math.min(Math.floor(around / 4), Math.ceil(aside / least) + 1);
  return ring.map((r, i) => {
    let free = r;
    for (let n = -reach; n < reach; n++) {
      const [k, next] = [(i + n + around) % around, (i + n + 1 + around) % around];
      const [p, q, w] = [ring[k] ?? r, ring[next] ?? r, thick[k] ?? most];
      const [from, to] = [angle(i + n) - angle(i), angle(i + n + 1) - angle(i)];
      // In a fold the corners are far from each other.
      const steps = Math.ceil((3 * Math.hypot(p - q, p * (to - from))) / w);
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const beside = p * Math.sin(from) * (1 - t) + q * Math.sin(to) * t;
        if (Math.abs(beside) >= w) continue;
        const along = p * Math.cos(from) * (1 - t) + q * Math.cos(to) * t;
        free = Math.min(free, along - Math.sqrt(w * w - beside * beside));
      }
    }
    return free;
  });
}
