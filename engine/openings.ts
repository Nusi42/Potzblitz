// Openings through the wall, in rows around it, with bars of an even width between them.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";
import { surface } from "./surface.ts";

type Point = [number, number];
/** A place that stays closed: its middle and half its size, in turns and in mm. */
export interface Closed {
  a: number;
  z: number;
  wide: number;
  high: number;
}
const TURN = 2 * Math.PI;

/** A convex outline, anticlockwise, with every edge moved in; undefined if nothing is left. */
function inset(points: Point[], by: number): Point[] | undefined {
  const n = points.length;
  const lines = points.map((p, i) => {
    const q = points[(i + 1) % n] ?? p;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [x, y] = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];
    return { x, y, at: x * p[0] + y * p[1] + by };
  });
  // The middle is the farthest from all edges here.
  if (lines.some((l) => l.at > -0.4)) return undefined;
  return lines.map((l, i) => {
    const k = lines[(i + n - 1) % n] ?? l;
    const by = k.x * l.y - k.y * l.x;
    return [(k.at * l.y - l.at * k.y) / by, (k.x * l.at - l.x * k.at) / by];
  });
}

/** One opening of a width and a height between rows, before the bars take their part. */
function shapeOf(open: Design["open"], w: number, h: number): Point[] {
  const x = w / 2;
  switch (open) {
    case "none":
      return [];
    case "diamonds":
      return [
        [0, -h],
        [x, 0],
        [0, h],
        [-x, 0],
      ];
    case "honeycomb":
      return [
        [0, (-2 * h) / 3],
        [x, -h / 3],
        [x, h / 3],
        [0, (2 * h) / 3],
        [-x, h / 3],
        [-x, -h / 3],
      ];
    case "slots": {
      // A roof instead of a lintel, which prints without supports.
      const eaves = h / 2 - Math.min(x, 0.8 * h);
      return [
        [-x, -h / 2],
        [x, -h / 2],
        [x, eaves],
        [0, h / 2],
        [-x, eaves],
      ];
    }
    case "rounds": {
      const r = Math.min(x, h / 2);
      return Array.from({ length: 20 }, (_, i) => {
        const w = (TURN * i) / 20;
        return [r * Math.cos(w), r * Math.sin(w)];
      });
    }
    case "leaves":
      return Array.from({ length: 16 }, (_, i) => {
        const t = i < 8 ? -1 + i / 4 : 1 - (i - 8) / 4;
        return [(i < 8 ? 1 : -1) * x * (1 - t * t), (t * h) / 2];
      });
  }
}
/** Rows that reach into each other, each moved on by half an opening. */
const STAGGERED: readonly Design["open"][] = ["diamonds", "honeycomb", "rounds"];

/** What to cut out of the wall between two heights; undefined if no opening has room. */
export function openings(
  { CrossSection }: Kernel,
  d: Design,
  from: number,
  to: number,
  closed: readonly Closed[],
): Manifold | undefined {
  const s = surface(d);
  // One row of diamonds is as high as two steps, one of combs as four thirds.
  const more = d.open === "diamonds" ? 1 : d.open === "honeycomb" ? 1 / 3 : 0;
  const h = (to - from) / (d.openRows + more);
  const first = from + (h * (1 + more)) / 2;
  const flat = TURN * d.diameter;
  const all: Point[][] = [];
  for (let j = 0; j < d.openRows; j++) {
    const z = first + j * h;
    const v = z / d.height;
    for (let i = 0; i < d.openCount; i++) {
      const a = (i + (STAGGERED.includes(d.open) && j % 2 ? 0.5 : 0)) / d.openCount;
      const around = TURN * Math.max(1, s.base(a, v));
      const w = around / d.openCount;
      const world = s.turned(a, v);
      const hidden = closed.some((c) => {
        const off = world - c.a - Math.round(world - c.a);
        const reach = STAGGERED.includes(d.open) ? h : h / 2;
        return Math.abs(off) < c.wide + w / 2 / around && Math.abs(z - c.z) < c.high + reach;
      });
      if (hidden) continue;
      const hole = inset(shapeOf(d.open, w, h), d.bar / 2);
      if (hole) all.push(hole.map(([x, y]) => [(a + x / around) * flat, z + y]));
    }
  }
  if (all.length === 0) return undefined;
  const beyond = (d.texture === "none" ? 0 : d.depth) + 2;
  return new CrossSection(all)
    .extrude(1)
    .refineToLength(4)
    .warp((p) => {
      const [a, v] = [p[0] / flat, Math.min(1, Math.max(0, p[1] / d.height))];
      const base = s.base(a, v);
      const r = p[2] < 0.5 ? 0.45 * base : base + beyond;
      const w = TURN * s.turned(a, v);
      [p[0], p[1], p[2]] = [r * Math.sin(w), -r * Math.cos(w), s.z(a, v)];
    });
}
