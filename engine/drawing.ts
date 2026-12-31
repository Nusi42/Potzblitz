// A pattern the user draws: strokes on a tile, and how the tile is repeated on the wall.
// Strokes are kept rather than pixels, so a drawing is small and as fine at any size.
import { chance } from "./chance.ts";
import type { Design } from "./design.ts";

export const TOOLS = ["brush", "spray", "eraser"] as const;
export const REPEATS = ["all", "diagonal", "around", "up", "once"] as const;

export interface Stroke {
  tool: (typeof TOOLS)[number];
  /** The radius, in thousandths of the tile's width. */
  size: number;
  /** Which filament, counted on from the pattern's. */
  ink: number;
  /** Places by turns across and up, in thousandths of the tile; beyond it they come in again. */
  at: readonly number[];
}

export const STROKE_LIMITS = { size: [5, 400], ink: [0, 15], at: [-1000, 2000] } as const;
/** So many numbers all strokes of a drawing may have together. */
export const MOST_PLACES = 12000;

/** Strokes from anywhere; what is none is left out. */
export function toDrawing(from: unknown): Stroke[] {
  const out: Stroke[] = [];
  let left = MOST_PLACES;
  for (const one of Array.isArray(from) ? (from as unknown[]) : []) {
    const { tool, size, ink, at } = (one ?? {}) as Record<string, unknown>;
    const known = TOOLS.find((t) => t === tool);
    const whole = (v: unknown, [min, max]: readonly [number, number], usual: number) =>
      typeof v === "number" && Number.isFinite(v)
        ? Math.min(max, Math.max(min, Math.round(v)))
        : usual;
    if (!known || !Array.isArray(at) || at.length < 2 || at.length > left) continue;
    const places = (at as unknown[]).map((v) => whole(v, STROKE_LIMITS.at, 0));
    if (places.length % 2) places.pop();
    left -= places.length;
    out.push({
      tool: known,
      size: whole(size, STROKE_LIMITS.size, 40),
      ink: whole(ink, STROKE_LIMITS.ink, 0),
      at: places,
    });
  }
  return out;
}

/** How many places a tile is made of, across and up. */
export const FINE = 176;
/** How much of each ink is where on a tile, 0 to 1, by rows from below. */
export type Tile = Map<number, Float32Array>;

export interface Edges {
  /** The tile's height as a part of its width. */
  ratio: number;
  /** Whether what leaves it on one side comes in on the other. */
  across: boolean;
  up: boolean;
}

/** Puts one more stroke on a tile; `n` tells the strokes of a spray apart. */
export function stroke(tile: Tile, s: Stroke, n: number, { ratio, across, up }: Edges): void {
  const cover = new Float32Array(FINE * FINE);
  const wrap = (i: number, wraps: boolean) =>
    wraps ? ((i % FINE) + FINE) % FINE : i >= 0 && i < FINE ? i : -1;
  /** A round from one place to another, in parts of the tile's width. */
  const line = (x0: number, y0: number, x1: number, y1: number, r: number) => {
    const soft = Math.min(r * 0.6, 1.2 / FINE);
    const far = r + soft;
    const [dx, dy] = [x1 - x0, y1 - y0];
    const long = dx * dx + dy * dy;
    const [low, high] = [Math.min(y0, y1) - far, Math.max(y0, y1) + far];
    const [left, right] = [Math.min(x0, x1) - far, Math.max(x0, x1) + far];
    for (let j = Math.floor((low / ratio) * FINE); j <= (high / ratio) * FINE; j++) {
      const row = wrap(j, up);
      if (row < 0) continue;
      const y = ((j + 0.5) / FINE) * ratio;
      for (let i = Math.floor(left * FINE); i <= right * FINE; i++) {
        const column = wrap(i, across);
        if (column < 0) continue;
        const x = (i + 0.5) / FINE;
        const t = long > 0 ? ((x - x0) * dx + (y - y0) * dy) / long : 0;
        const k = Math.min(1, Math.max(0, t));
        const off = Math.hypot(x - x0 - k * dx, y - y0 - k * dy);
        const much = Math.min(1, Math.max(0, (far - off) / (2 * soft)));
        const p = row * FINE + column;
        if (much > (cover[p] ?? 0)) cover[p] = much;
      }
    }
  };
  const r = s.size / 1000;
  const place = (i: number) =>
    [(s.at[i] ?? 0) / 1000, ((s.at[i + 1] ?? 0) / 1000) * ratio] as const;
  for (let i = 0; i < s.at.length; i += 2) {
    const [x, y] = place(i);
    if (s.tool === "spray") {
      // Denser in the middle, and no dot finer than a nozzle can print.
      const dot = Math.max(0.016, 0.11 * r);
      for (let k = 0; k < 9; k++) {
        const w = 2 * Math.PI * chance(i, k, 31 * n + 1);
        const off = r * chance(i, k, 31 * n + 2) ** 0.8;
        const [px, py] = [x + off * Math.cos(w), y + off * Math.sin(w)];
        line(px, py, px, py, dot * (0.6 + 0.8 * chance(i, k, 31 * n + 3)));
      }
    } else {
      const [x0, y0] = place(Math.max(0, i - 2));
      line(x0, y0, x, y, r);
    }
  }
  if (s.tool !== "eraser" && !tile.has(s.ink)) tile.set(s.ink, new Float32Array(FINE * FINE));
  for (const [ink, map] of tile)
    for (let p = 0; p < map.length; p++) {
      const [was, much] = [map[p] ?? 0, cover[p] ?? 0];
      map[p] = s.tool !== "eraser" && ink === s.ink ? Math.max(was, much) : Math.min(was, 1 - much);
    }
}

const made = new WeakMap<readonly Stroke[], Map<string, Tile>>();
export function tileOf(drawing: readonly Stroke[], edges: Edges): Tile {
  let kept = made.get(drawing);
  if (!kept) made.set(drawing, (kept = new Map<string, Tile>()));
  const key = `${edges.ratio.toFixed(4)} ${edges.across} ${edges.up}`;
  let tile = kept.get(key);
  if (!tile) {
    tile = new Map();
    for (const [n, s] of drawing.entries()) stroke(tile, s, n, edges);
    kept.set(key, tile);
  }
  return tile;
}

/** How large a tile gets on the wall, in mm, and whether its neighbours touch it. */
export function edgesOf(d: Design): Edges & { wide: number } {
  const wide = (Math.PI * d.diameter) / d.count;
  const ratio = d.repeat === "diagonal" ? 1 : d.height / d.rows / wide;
  return {
    wide,
    // Beyond this a tile is a line, whatever is drawn on it.
    ratio: Math.min(20, Math.max(0.05, ratio)),
    across: d.repeat !== "once" && d.repeat !== "up",
    up: d.repeat === "all" || d.repeat === "up" || (d.repeat === "diagonal" && d.gap === 0),
  };
}

const fract = (x: number) => x - Math.floor(x);

/** The place on the tile, both 0 to 1, for one on the wall; undefined where there is none. */
export function onTile(d: Design, a: number, v: number): [number, number] | undefined {
  switch (d.repeat) {
    case "all": {
      const y = v * d.rows;
      return [fract(a * d.count - d.shift * Math.floor(y)), fract(y)];
    }
    case "diagonal": {
      // The tiles are turned as a whole, and by so much that they meet again behind.
      const around = Math.PI * d.diameter;
      const [m, n] = [d.count, d.strands * (d.gap + 1)];
      const up = (v * d.height) / around;
      const side = d.leftwards ? -a : a;
      const y = m * up - n * side;
      if (((Math.floor(y) % (d.gap + 1)) + d.gap + 1) % (d.gap + 1) !== 0) return undefined;
      const x = m * side + n * up;
      return [fract(d.leftwards ? -x : x), fract(y)];
    }
    case "around":
    case "up":
    case "once": {
      const from = a - d.drawAround / 360;
      const x = (d.repeat === "around" ? from : from - Math.round(from)) * d.count + 0.5;
      const y = (v - d.drawUp) * d.rows + 0.5;
      if (d.repeat !== "around" && (x < 0 || x >= 1)) return undefined;
      if (d.repeat !== "up" && (y < 0 || y >= 1)) return undefined;
      return [fract(x), fract(y)];
    }
  }
}

/** How much of an ink is at a place on the wall, between the places of the tile, too. */
export function inkAt(d: Design, a: number, v: number, ink?: number): number {
  if (d.drawing.length === 0) return 0;
  const at = onTile(d, a, v);
  if (!at) return 0;
  const edges = edgesOf(d);
  const tile = tileOf(d.drawing, edges);
  const [x, y] = [at[0] * FINE - 0.5, at[1] * FINE - 0.5];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [x - i, y - j];
  const near = (k: number, wraps: boolean) =>
    wraps ? (k + FINE) % FINE : Math.min(FINE - 1, Math.max(0, k));
  const [i0, i1] = [near(i, edges.across), near(i + 1, edges.across)];
  const [j0, j1] = [near(j, edges.up) * FINE, near(j + 1, edges.up) * FINE];
  let most = 0;
  for (const [own, map] of tile) {
    if (ink !== undefined && own !== ink) continue;
    const low = (map[j0 + i0] ?? 0) * (1 - s) + (map[j0 + i1] ?? 0) * s;
    const high = (map[j1 + i0] ?? 0) * (1 - s) + (map[j1 + i1] ?? 0) * s;
    most = Math.max(most, low * (1 - t) + high * t);
  }
  return most;
}

/** The inks that a drawing has, each once, in their order. */
export const inksOf = (drawing: readonly Stroke[]): number[] =>
  [...new Set(drawing.filter((s) => s.tool !== "eraser").map((s) => s.ink))].sort((a, b) => a - b);
