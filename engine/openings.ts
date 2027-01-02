// Openings through the wall, in rows around it, with bars of an even width between them.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { evenly, type Design } from "./design.ts";
import { chance } from "./chance.ts";
import { allStacked } from "./mesh.ts";
import { behindFace } from "./shell.ts";
import { bentAround, standsOut, surface } from "./surface.ts";
import { TURN } from "./turn.ts";

type Point = [number, number];
/** A place that stays closed: its middle and half its size, in turns and in mm. */
export interface Closed {
  a: number;
  z: number;
  wide: number;
  high: number;
}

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
    // Those of cells are made below, each from its neighbours, and arches elsewhere.
    case "cells":
    case "arches":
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

/** What is nearest to one of the points strewn over the rows, less half a bar, with round corners. */
function cell(d: Design, i: number, j: number, w: number, h: number): [x: number, y: number][] {
  const point = (p: number, q: number): Point => {
    const column = ((p % d.openCount) + d.openCount) % d.openCount;
    const off = (seed: number) => 0.15 + 0.7 * chance(column, q, d.seed + seed);
    return [(p + off(0) + (q % 2 ? 0.5 : 0) - i) * w, (q + off(7919) - j - 0.5) * h];
  };
  const [px, py] = point(i, j);
  let shape: Point[] = [
    [px - 2 * w, -h / 2],
    [px + 2 * w, -h / 2],
    [px + 2 * w, h / 2],
    [px - 2 * w, h / 2],
  ];
  // The first row and the last end evenly, the others where their neighbours begin.
  if (j > 0) shape = shape.map(([x, y]) => [x, y < 0 ? -2 * h : y]);
  if (j < d.openRows - 1) shape = shape.map(([x, y]) => [x, y > 0 ? 2 * h : y]);
  for (let q = Math.max(0, j - 2); q <= Math.min(d.openRows - 1, j + 2); q++)
    for (let p = i - 3; p <= i + 3; p++) {
      if (p === i && q === j) continue;
      const [x, y] = point(p, q);
      const long = Math.hypot(x - px, y - py) || 1;
      const [nx, ny] = [(x - px) / long, (y - py) / long];
      const far = nx * (px + x) * 0.5 + ny * (py + y) * 0.5 - d.bar / 2;
      const out = ([x, y]: Point) => nx * x + ny * y - far;
      shape = shape.flatMap((a, k): Point[] => {
        const b = shape[(k + 1) % shape.length] ?? a;
        const [s, t] = [out(a), out(b)];
        const cut: Point = [
          a[0] + ((b[0] - a[0]) * s) / (s - t),
          a[1] + ((b[1] - a[1]) * s) / (s - t),
        ];
        return [...(s <= 0 ? [a] : []), ...(s < 0 !== t < 0 ? [cut] : [])];
      });
    }
  for (let n = 0; n < 3; n++)
    shape = shape.flatMap((a, k): Point[] => {
      const b = shape[(k + 1) % shape.length] ?? a;
      return [0.25, 0.75].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    });
  const [xs, ys] = [shape.map((p) => p[0]), shape.map((p) => p[1])];
  const size = (all: number[]) => Math.max(...all) - Math.min(...all);
  return shape.length > 2 && size(xs) > 1.5 && size(ys) > 1.5 ? shape : [];
}

/** The skin that is left behind openings, in mm, and the wall that it takes. */
const SKIN = { most: 1.6, least: 0.8 };
export const SKINNED_WALL = 2 * SKIN.least;
const skin = (wall: number): number => Math.min(SKIN.most, wall - SKIN.least);
/** Whether openings are closed behind by a skin down to some height. */
export const skinned = (d: Design): boolean => d.openSkin > 0 && d.wall >= SKINNED_WALL;

/** One outline at its place along the wall laid flat, and its middle. */
interface Hole {
  points: Point[];
  x: number;
  z: number;
}
/** An outline around its own middle, which is where it shrinks to. */
function holeAt(points: Point[], x: number, z: number): Hole {
  let [area, mx, my] = [0, 0, 0];
  for (const [i, p] of points.entries()) {
    const q = points[(i + 1) % points.length] ?? p;
    const part = p[0] * q[1] - q[0] * p[1];
    area += part;
    mx += ((p[0] + q[0]) * part) / 3;
    my += ((p[1] + q[1]) * part) / 3;
  }
  const [cx, cy] = [mx / area, my / area];
  return { points: points.map(([px, py]) => [px - cx, py - cy]), x: x + cx, z: z + cy };
}
/** What to cut out of the wall, and whether some of it goes all the way through. */
export interface Openings {
  holes: Manifold;
  through: boolean;
  /** How many a skin closes. */
  closed: number;
}

/**
 * What to cut out of the wall between two heights; undefined if no opening has room. `step` is the
 * size of the triangles.
 */
export function openings(
  kernel: Kernel,
  d: Design,
  from: number,
  to: number,
  closed: readonly Closed[],
  step: number,
): Openings | undefined {
  const s = surface(d);
  // One row of diamonds is as high as two steps, one of combs as four thirds.
  const more = d.open === "diamonds" ? 1 : d.open === "honeycomb" ? 1 / 3 : 0;
  const h = (to - from) / (d.openRows + more);
  const first = from + (h * (1 + more)) / 2;
  const flat = TURN * d.diameter;
  const all: Hole[] = [];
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
      const hole =
        d.open === "cells" ? cell(d, i, j, w, h) : inset(shapeOf(d.open, w, h), d.bar / 2);
      const outside = ([x, y]: Point) => s.cover(a + x / around, (z + y) / d.height) < 0;
      if (hole && hole.length > 0 && !(d.openWithin && hole.some(outside)))
        all.push(
          holeAt(
            hole.map(([x, y]) => [(x / around) * flat, y]),
            a * flat,
            z,
          ),
        );
    }
  }
  if (all.length === 0) return undefined;
  const beyond = standsOut(d) + 2;
  const bent = (flatly: Manifold, radius: Parameters<typeof bentAround>[3]) =>
    bentAround(d, flatly, flat, radius);
  if (d.openNarrow === 0 && !skinned(d)) {
    const placed = all.map((h) => h.points.map(([x, y]): Point => [h.x + x, h.z + y]));
    const holes = new kernel.CrossSection(placed).extrude(1);
    return {
      holes: bent(holes, (p, base) => (p < 0.5 ? 0.45 * base : base + beyond)),
      through: true,
      closed: 0,
    };
  }
  // From the middle out to the soil, the face of the wall and beyond it. They get wider only
  // in the wall itself, as far as they go into it.
  const cut = (some: readonly Hole[], deep: number, farther: boolean): Manifold[] => {
    if (some.length === 0) return [];
    const inner = 1 - (d.openNarrow * deep) / d.wall;
    const layers = [...(farther ? [[0, inner]] : []), [1, inner], [2, 1], [3, 1]];
    const body = allStacked(
      kernel,
      some.map(({ points, x, z }) => ({
        ...{ x, y: z },
        rings: layers.map(([p = 0, size = 1]) =>
          points.map(([x, y]) => [x * size, y * size, p] as const),
        ),
      })),
    );
    // Where the inside follows the pattern the wall is at its face, and the skin as well.
    const behind = farther ? undefined : behindFace(kernel, d, deep, step);
    const into = behind ? d.wall : deep;
    const cutter = bent(body, (p, base, a, v) => {
      const outer = s.outer(a, v);
      const face = evenly(d) ? outer : Math.min(base, outer);
      const from = Math.max(base, face);
      if (p <= 1) return farther ? 0.45 * base + p * (face - into - 0.45 * base) : face - into;
      return p <= 2 ? face - into + (p - 1) * (from - face + into) : from + (p - 2) * beyond;
    });
    return [behind ? cutter.subtract(behind) : cutter];
  };
  const border = skinned(d) ? (1 - d.openSkin) * d.height : Infinity;
  const through = all.filter((h) => h.z < border);
  const blind = all.filter((h) => h.z >= border);
  const holes = kernel.Manifold.union([
    ...cut(through, d.wall, true),
    ...cut(blind, d.wall - skin(d.wall), false),
  ]);
  return { holes, through: through.length > 0, closed: blind.length };
}
