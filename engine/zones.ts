// A pot of several filaments: what stands out of its pattern, its rim, its foot, its inside
// and stripes are cut out of it and become bodies of their own, in the place they had.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { chance } from "./chance.ts";
import type { Design } from "./design.ts";
import { CREAM, plain, SLATE } from "./filaments.ts";
import { aside, flush, surface, type Surface } from "./surface.ts";
import { inks } from "./textures.ts";

export const STRIPES = ["none", "rings", "waves", "upright", "checks"] as const;
/** The line between the rim or the foot and the rest. */
export const EDGES = ["straight", "waves", "zigzag", "drips", "slant"] as const;
/** What can have a filament of its own; in this order it takes its place from the rest. */
export const ZONES = ["pattern", "rim", "foot", "inside", "stripes"] as const;
export type Zone = (typeof ZONES)[number];
export interface Cut {
  name: Zone;
  solid: Manifold;
  /** Which of the stripes' filaments, counted on from the one that is chosen. */
  turn: number;
}

const TURN = 2 * Math.PI;
/** From this part of its depth on a pattern has its own colour. */
const PEAK = 0.35;
/** How deep a pattern lies in the wall that is flush with it, in mm. */
const INLAY = 0.8;
/** How fast a cutter leaves the wall at the edge of a colour, in mm. */
const SLOPE = 5;
/** How many corners a cutter has around. */
const AROUND = 720;
/** And how many rings from its middle outwards. */
const ACROSS = 10;

/** Whether a zone is cut out at all. */
export const zoned = (d: Design, zone: Zone): boolean =>
  !d.solid &&
  d.filaments.length > 1 &&
  d.wears[zone] >= 0 &&
  (zone !== "pattern" || d.texture !== "none") &&
  (zone !== "stripes" || d.stripes !== "none");

/** Mixes to begin with, for every pot: what they set, after everything is as the pot. */
export const MIXES = {
  pattern: { zones: ["pattern"], inlaid: false },
  flush: { zones: ["pattern"], inlaid: true },
  dipped: { zones: ["foot"], footZone: 0.35, zoneEdge: "straight" },
  slanted: { zones: ["foot"], footZone: 0.25, zoneEdge: "slant", zoneTilt: 0.4 },
  half: {
    zones: [],
    stripes: "upright",
    stripeCount: 1,
    stripeWide: 0.5,
    stripeTurns: 0,
    stripeAround: 90,
  },
  glaze: { zones: ["rim"], rimZone: 0.2, zoneEdge: "drips", zoneWaves: 14 },
  inside: { zones: ["inside"] },
  rings: { zones: [], stripes: "rings", stripeRows: 6, stripeWide: 0.5 },
  waves: { zones: [], stripes: "waves", stripeRows: 5, stripeCount: 6, stripeWide: 0.45 },
  spiral: { zones: [], stripes: "upright", stripeCount: 8, stripeWide: 0.5, stripeTurns: 0.5 },
  checks: { zones: [], stripes: "checks", stripeCount: 10, stripeRows: 7, stripeTurns: 0 },
  turn: { zones: [], stripes: "rings", stripeRows: 12, stripeWide: 1, stripesInTurn: true },
} satisfies Record<string, { zones: Zone[] } & Partial<Design>>;
export type Mix = keyof typeof MIXES;

/** What a mix changes of a design; the first filament that is not the pot's is added. */
export function mixed(d: Design, mix: Mix): Partial<Design> {
  const { zones, ...own }: { zones: Zone[] } & Partial<Design> = MIXES[mix];
  const filaments =
    d.filaments.length > 1
      ? d.filaments
      : [...d.filaments, plain(d.filaments[0]?.colour === CREAM ? SLATE : CREAM)];
  const other = (d.wears.pot + 1) % filaments.length;
  const wears = { ...d.wears, ...{ pattern: -1, rim: -1, foot: -1, inside: -1 }, stripes: other };
  for (const zone of zones) wears[zone] = other;
  return { stripes: "none", stripesInTurn: false, ...own, filaments, wears };
}

/** Rings of corners one above the other, closed at both ends. */
function stacked(
  { Manifold, Mesh }: Kernel,
  rings: readonly (readonly [x: number, y: number, z: number])[][],
): Manifold {
  const n = rings[0]?.length ?? 0;
  const middle = (ring: (typeof rings)[number] = []) => [
    0,
    0,
    ring.reduce((sum, p) => sum + p[2], 0) / n,
  ];
  const at = [...rings.flat(2), ...middle(rings[0]), ...middle(rings.at(-1))];
  const [low, high] = [n * rings.length, n * rings.length + 1];
  const top = n * (rings.length - 1);
  const triangles: number[] = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    triangles.push(low, k, i, high, top + i, top + k);
    for (let j = 1; j < rings.length; j++) {
      const [a, b] = [(j - 1) * n, j * n];
      triangles.push(a + i, a + k, b + k, a + i, b + k, b + i);
    }
  }
  return new Manifold(
    new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(at),
      triVerts: new Uint32Array(triangles),
    }),
  );
}
const corner = (w: number, r: number, z: number) =>
  [r * Math.sin(TURN * w), -r * Math.cos(TURN * w), z] as const;
const angles = (n: number) => Array.from({ length: n }, (_, i) => i / n);

/** Everything within a radius that changes with the place, from a height upwards. */
function within(
  kernel: Kernel,
  d: Design,
  s: Surface,
  radius: (a: number, v: number) => number,
  from: number,
  step: number,
): Manifold {
  const n = Math.ceil(Math.max(120, (Math.PI * d.diameter) / step));
  const rows = Math.ceil(Math.max(24, d.height / step));
  const ring = (v: number, z: (a: number) => number) =>
    angles(n).map((a) => corner(s.turned(a, v), Math.max(1, radius(a, v)), z(a)));
  const beyond = d.height + d.rimHeight + 5;
  const begin = Math.max(0, from / d.height);
  return stacked(kernel, [
    ...(from < 0 ? [ring(0, () => from)] : []),
    ...Array.from({ length: rows + 1 }, (_, j) => {
      const v = begin + ((1 - begin) * j) / rows;
      return ring(v, (a) => s.z(a, v));
    }),
    ring(1, () => beyond),
  ]);
}

/** Everything between two heights. */
const flat = ({ Manifold }: Kernel, d: Design, low: number, high: number): Manifold => {
  const far = d.diameter / 2 + d.depth + 30;
  return Manifold.cylinder(high - low, far, far, 48).translate([0, 0, low]);
};

/** The same with heights that may change going around. */
function slab(
  kernel: Kernel,
  d: Design,
  low: (a: number) => number,
  high: (a: number) => number,
  turned: (a: number) => number = (a) => a,
): Manifold {
  const far = d.diameter / 2 + d.depth + 30;
  // Full waves already near the middle, so they are as high on every wall.
  const ring = (r: number, z: (a: number) => number) =>
    angles(AROUND).map((a) => corner(turned(a), r, z(a)));
  // Many short triangles are cut much faster than a few long ones across everything.
  const out = Array.from({ length: ACROSS + 1 }, (_, i) => 2 + ((far - 2) * i) / ACROSS);
  const under = out.map((r) => ring(r, low));
  return stacked(kernel, [...under, ...out.toReversed().map((r) => ring(r, high))]);
}

/** How far the edge of the rim or the foot is off its place, 0 to 1. */
function edgeAt({ zoneEdge, zoneWaves, seed }: Design, a: number): number {
  const x = a * zoneWaves;
  const t = x - Math.floor(x);
  const tent = 1 - Math.abs(2 * t - 1);
  switch (zoneEdge) {
    case "straight":
      return 0;
    case "waves":
      return 0.5 - 0.5 * Math.cos(TURN * x);
    case "zigzag":
      return tent;
    case "slant":
      return 0.5 + 0.5 * Math.sin(TURN * a);
    case "drips": {
      // Each runs as far as it likes, round at its end and narrower than the gap above it.
      const long = 0.25 + 0.75 * chance(Math.floor(x) % zoneWaves, 7, seed);
      const near = Math.min(1, Math.max(0, (tent - 0.3) / 0.7));
      return long * Math.sqrt(1 - (1 - near) ** 2);
    }
  }
}
/** How far waves, teeth and drips of an edge reach, in mm. */
const REACH = 0.16;
const reach = (d: Design) =>
  d.zoneEdge === "slant" ? d.zoneTilt * d.height : Math.min(30, REACH * d.height);

/** A sector between two angles from the foot to above the rim, turning with the pot. */
function sector(kernel: Kernel, d: Design, s: Surface, from: number, to: number): Manifold {
  const far = d.diameter / 2 + d.depth + 30;
  const near = 0.12 * d.diameter;
  const beyond = d.height + d.rimHeight + 5;
  const rows = Math.ceil(24 + (Math.abs(d.twist) + 360 * Math.abs(d.stripeTurns)) / 6);
  const across = Math.max(2, Math.ceil((to - from) * 120));
  const arc = Array.from({ length: across + 1 }, (_, i) => from + ((to - from) * i) / across);
  const rings = Array.from({ length: rows + 1 }, (_, j) => {
    const z = -1 + ((beyond + 1) * j) / rows;
    const v = z / d.height;
    const w = (a: number) => s.turned(a, v) + d.stripeTurns * v;
    return [
      ...arc.map((a) => corner(w(a), far, z)),
      ...arc.toReversed().map((a) => corner(w(a), near, z)),
    ];
  });
  return prism(kernel, rings, across + 1);
}
/** Rings of an outer and an inner arc with as many corners each, closed at both ends. */
function prism(
  { Manifold, Mesh }: Kernel,
  rings: readonly (readonly [number, number, number])[][],
  m: number,
): Manifold {
  const n = 2 * m;
  const top = n * (rings.length - 1);
  const triangles: number[] = [];
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const [a, b] = [(j - 1) * n, j * n];
      triangles.push(a + i, a + k, b + k, a + i, b + k, b + i);
    }
  for (let i = 0; i < m - 1; i++) {
    const [p, q, r, t] = [i, i + 1, n - 2 - i, n - 1 - i];
    triangles.push(p, r, q, p, t, r, top + p, top + q, top + r, top + p, top + r, top + t);
  }
  return new Manifold(
    new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(rings.flat(2)),
      triVerts: new Uint32Array(triangles),
    }),
  );
}

/** The cutters of the stripes, for each filament that they take in turn. */
function stripes(kernel: Kernel, d: Design, s: Surface): Manifold[] {
  const { Manifold } = kernel;
  const turns = d.stripesInTurn ? Math.max(1, d.filaments.length) : 1;
  const all: Manifold[][] = Array.from({ length: turns }, () => []);
  const put = (i: number, m: Manifold) => all[i % turns]?.push(m);
  const beyond = d.height + d.rimHeight + 5;
  const rings = (wave: number, wide: number, shift = 0) =>
    Array.from({ length: d.stripeRows }, (_, i) => {
      const from = (i + shift + (1 - wide) / 2) / d.stripeRows;
      const swing = (a: number) =>
        ((wave * 0.35) / d.stripeRows) * Math.sin(TURN * a * d.stripeCount);
      const z = (part: number) => (a: number) => {
        const v = part + swing(a);
        // What reaches the rim goes over it, however it is shaped.
        return v >= 0.999 ? beyond : v * d.height;
      };
      const to = from + wide / d.stripeRows;
      return wave === 0 ? flat(kernel, d, z(from)(0), z(to)(0)) : slab(kernel, d, z(from), z(to));
    });
  const sectors = (wide: number, shift = 0) =>
    Array.from({ length: d.stripeCount }, (_, i) => {
      const middle = (i + shift) / d.stripeCount + d.stripeAround / 360;
      const half = wide / 2 / d.stripeCount;
      return sector(kernel, d, s, middle - half, middle + half);
    });
  switch (d.stripes) {
    case "none":
      break;
    case "rings":
    case "waves":
      rings(d.stripes === "waves" ? 1 : 0, d.stripeWide).forEach((m, i) => put(i, m));
      break;
    case "upright":
      sectors(d.stripeWide).forEach((m, i) => put(i, m));
      break;
    case "checks": {
      const levels = rings(0, 1);
      const [even, odd] = [sectors(0.5), sectors(0.5, 0.5)].map((m) => Manifold.union(m));
      levels.forEach((level, i) => {
        const columns = i % 2 ? odd : even;
        if (columns) put(i, level.intersect(columns));
      });
    }
  }
  return all.map((m) => Manifold.union(m));
}

/**
 * The same without cutting anything, for small pictures: which filament is seen at a place on
 * the pot, as a number in the list of what there is. The pot itself is the first.
 */
export function painted(d: Design): {
  parts: { name: "pot" | Zone; turn: number }[];
  at: (x: number, y: number, z: number) => number;
} {
  const s = surface(d);
  const has = new Set(ZONES.filter((zone) => zoned(d, zone)));
  const all = inks(d);
  const into = flush(d) ? INLAY : 0;
  const turns = d.stripesInTurn ? Math.max(1, d.filaments.length) : 1;
  const parts: ReturnType<typeof painted>["parts"] = [{ name: "pot", turn: 0 }];
  const index = (name: Zone, turn = 0) => {
    const i = parts.findIndex((p) => p.name === name && p.turn === turn);
    return i >= 0 ? i : parts.push({ name, turn }) - 1;
  };
  const fract = (x: number) => x - Math.floor(x);
  const isStriped = (w: number, z: number): number | undefined => {
    const v = z / d.height;
    const level = (u: number) => Math.min(d.stripeRows - 1, Math.max(0, Math.floor(u)));
    const off = s.back(w - d.stripeTurns * v, v) - d.stripeAround / 360;
    switch (d.stripes) {
      case "none":
        return undefined;
      case "rings":
      case "waves": {
        const swing = d.stripes === "waves" ? 0.35 * Math.sin(TURN * w * d.stripeCount) : 0;
        const u = v * d.stripeRows - swing;
        return Math.abs(u - level(u) - 0.5) < d.stripeWide / 2 ? level(u) : undefined;
      }
      case "upright": {
        const t = fract(off) * d.stripeCount;
        const i = Math.round(t);
        return Math.abs(t - i) < d.stripeWide / 2 ? i % d.stripeCount : undefined;
      }
      case "checks": {
        const i = level(v * d.stripeRows);
        const t = fract(off) * d.stripeCount - (i % 2 ? 0.5 : 0);
        return Math.abs(t - Math.round(t)) < 0.25 ? i : undefined;
      }
    }
  };
  const at = (x: number, y: number, z: number) => {
    const [ax, ay] = aside(d, z);
    const [r, w] = [Math.hypot(x - ax, y - ay), Math.atan2(x - ax, ay - y) / TURN];
    let v = Math.min(1, Math.max(0, z / d.height));
    let a = fract(s.back(w, v));
    // A rim that goes up and down takes what is below it along.
    if (d.rim !== "flat")
      for (let i = 0; i < 3; i++) {
        v = Math.min(1, Math.max(0, v + (z - s.z(a, v)) / d.height));
        a = fract(s.back(w, v));
      }
    const base = s.base(a, v);
    const inside = r < Math.min(base, s.outer(a, v)) - d.wall / 2;
    if (has.has("pattern") && !inside && r > base - into) {
      if (all.length === 1 && !into) {
        if (r > base + PEAK * d.depth) return index("pattern", all[0]);
      } else {
        const much = all.map((ink) => s.much(a, v, ink));
        const most = Math.max(...much);
        if (most > PEAK) return index("pattern", all[much.indexOf(most)]);
      }
    }
    const edge = (part: number) => fract(s.back(w, part));
    if (has.has("rim")) {
      const [part, there] = [1 - d.rimZone, edge(1 - d.rimZone)];
      const straight = d.zoneEdge === "straight" && d.rim !== "slant";
      const low = straight ? part * d.height : s.z(there, part) - reach(d) * edgeAt(d, there);
      if (z > low) return index("rim");
    }
    if (has.has("foot") && z < d.footZone * d.height + reach(d) * edgeAt(d, edge(d.footZone)))
      return index("foot");
    if (has.has("inside") && inside && z > d.floor / 2) return index("inside");
    const striped = has.has("stripes") ? isStriped(w, z) : undefined;
    return striped === undefined ? 0 : index("stripes", striped % turns);
  };
  return { parts, at };
}

/** What is left of the pot, and what was cut out of it. */
export function cutUp(
  kernel: Kernel,
  d: Design,
  pot: Manifold,
  step: number,
): { pot: Manifold; own: Cut[] } {
  const s = surface(d);
  const cutters: Record<Zone, () => { cutter: Manifold; outside?: boolean; turn?: number }[]> = {
    pattern: () => {
      const all = inks(d);
      const into = flush(d) ? Math.min(INLAY, Math.max(0.3, d.wall - 0.8)) : 0;
      return all.map((ink) => {
        const radius = (a: number, v: number) => {
          const base = s.base(a, v);
          if (all.length === 1 && !into) return base + PEAK * d.depth;
          const own = s.much(a, v, ink);
          // Where another ink has more, or none is there, the cutter leaves the wall alone. It
          // comes out by a slope, so the line between two is where it is drawn.
          const other = Math.max(0, ...all.filter((i) => i !== ink).map((i) => s.much(a, v, i)));
          const off = into ? Math.max(PEAK - own, other - own) : Math.max(0, other - own);
          const from = into ? base : base + PEAK * d.depth;
          return from + Math.min(d.depth + 3, Math.max(-into, SLOPE * off));
        };
        return {
          cutter: within(kernel, d, s, radius, -1, into ? 0.7 * step : step),
          outside: true,
          turn: ink,
        };
      });
    },
    rim: () => {
      const v = 1 - d.rimZone;
      if (d.zoneEdge === "straight" && d.rim !== "slant") {
        return [{ cutter: flat(kernel, d, v * d.height, d.height + d.rimHeight + 5) }];
      }
      const low = (a: number) => s.z(a, v) - reach(d) * edgeAt(d, a);
      const high = () => d.height + d.rimHeight + 5;
      return [{ cutter: slab(kernel, d, low, high, (a) => s.turned(a, v)) }];
    },
    foot: () => {
      const v = d.footZone;
      if (d.zoneEdge === "straight") return [{ cutter: flat(kernel, d, -1, v * d.height) }];
      const high = (a: number) => v * d.height + reach(d) * edgeAt(d, a);
      return [
        {
          cutter: slab(
            kernel,
            d,
            () => -1,
            high,
            (a) => s.turned(a, v),
          ),
        },
      ];
    },
    inside: () => {
      // Flat faces of a pattern can lie behind the wall without it.
      const wall = (a: number, v: number) => Math.min(s.base(a, v), s.outer(a, v));
      const half = (a: number, v: number) => wall(a, v) - d.wall / 2;
      return [{ cutter: within(kernel, d, s, half, d.floor / 2, step) }];
    },
    stripes: () => stripes(kernel, d, s).map((cutter, turn) => ({ cutter, turn })),
  };
  const own: Cut[] = [];
  let left = pot;
  for (const name of ZONES) {
    if (!zoned(d, name)) continue;
    cutters[name]().forEach(({ cutter, outside, turn = 0 }) => {
      const [within, beyond] = left.split(cutter);
      const solid = outside ? beyond : within;
      if (solid.volume() < 1) return;
      left = outside ? within : beyond;
      own.push({ name, solid, turn });
    });
  }
  return { pot: left, own };
}
