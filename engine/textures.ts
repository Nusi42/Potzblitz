// The patterns: how far the wall stands out at a place, 0 to 1. `a` goes around once
// from 0 to 1, beginning in front, `v` from the foot to the rim.
import { clamp, smoothstep } from "../kit/print/numbers.ts";
import { cells, chance, noise } from "./chance.ts";
import { inkAt, inksOf } from "./drawing.ts";
import type { Design } from "./design.ts";
import { fract } from "./turn.ts";

type Pattern = (a: number, v: number, d: Design) => number;

/** Up and down once for every 1 of x, in straight lines. */
const tent = (x: number) => 1 - Math.abs(2 * fract(x) - 1);
const wave = (x: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
/** Half a ball of radius `r` around 0, 0. */
const ball = (x: number, y: number, r: number) =>
  Math.sqrt(Math.max(0, 1 - (x * x + y * y) / (r * r)));

/** Rows of cells, every other one moved by half: the place in the nearest, from its middle. */
function staggered(a: number, v: number, { count, rows }: Design): [number, number, number] {
  const row = Math.floor(v * rows);
  return [fract(a * count + (row % 2) / 2) - 0.5, fract(v * rows) - 0.5, row];
}
/** The nearest middle of cells in a honeycomb, and how far the cell's edge is, 0 to 1. */
function comb(a: number, v: number, { count, rows }: Design): [number, number, number] {
  let best: [number, number, number] = [9, 9, 9];
  const x = a * count;
  const y = v * rows;
  for (const row of [Math.floor(y), Math.floor(y) + 1]) {
    const half = (((row % 2) + 2) % 2) / 2;
    const dx = x - (Math.round(x - half) + half);
    const dy = y - row;
    const d = Math.max(Math.abs(dx), Math.abs(dx) / 2 + Math.abs(dy) * 0.75) * 2;
    if (d < best[2]) best = [dx, dy, d];
  }
  return best;
}

/** What a face is made of: a flat bump, in units of about a third of the height. */
const oval = (x: number, y: number, w: number, h: number) =>
  smoothstep(1, 0.75, Math.hypot(x / w, y / h));
/** A bent line: a part of a ring around 0, 0 that is `up` or down. */
const arc = (x: number, y: number, r: number, thick: number, up: 1 | -1) =>
  y * up < -0.2 * r ? smoothstep(thick, thick * 0.5, Math.abs(Math.hypot(x, y) - r)) : 0;

function face(parts: (x: number, y: number) => number): Pattern {
  return (a, v, d) => {
    const scale = Math.min(d.height, d.diameter * 1.1) / 3.1;
    const x = ((a > 0.5 ? a - 1 : a) * Math.PI * d.diameter) / scale;
    return Math.abs(x) > 2.2 ? 0 : clamp(parts(x, ((v - 0.5) * d.height) / scale));
  };
}
const cheeks = (x: number, y: number) => 0.5 * oval(Math.abs(x) - 1.15, y + 0.25, 0.22, 0.16);

const dome = (x: number, y: number) => Math.sqrt(Math.max(0, 1 - x * x - y * y));
/** A heart about 2 wide and high around 0, 0, highest in its middle. */
const heartAt = (x: number, y: number) =>
  Math.max(0, 1 - x * x - (1.15 * y + 0.1 - 0.75 * Math.sqrt(Math.abs(x))) ** 2);
/** A round arm by way of an elbow, with a hand at its end. */
function limb(x: number, y: number, a: number[], b: number[], c: number[], thick: number): number {
  const along = ([x0 = 0, y0 = 0]: number[], [x1 = 0, y1 = 0]: number[]) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
    return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
  };
  const near = Math.min(along(a, b), along(b, c)) / thick;
  const hand = Math.hypot(x - (c[0] ?? 0), y - (c[1] ?? 0)) / (1.25 * thick);
  // Its edge rises by a slope, which a mesh follows without teeth.
  return Math.max(0, 1 - Math.min(near, hand) ** 2) ** 0.8;
}
/** A small happy face, flatter than what is in front of it. */
const small = (x: number, y: number) =>
  0.5 *
  clamp(
    oval(Math.abs(x) - 0.42, y - 0.2, 0.13, 0.17) +
      arc(x, y + 0.06, 0.24, 0.07, 1) +
      0.5 * oval(Math.abs(x) - 0.78, y - 0.02, 0.15, 0.11),
  );
/** The same small shape in every place, as wide as it is high, and which row it is in. */
const motif =
  (shape: (x: number, y: number, row: number) => number): Pattern =>
  (a, v, d) => {
    const [x, y, row] = staggered(a, v, d);
    const [wide, high] = [(Math.PI * d.diameter) / d.count, d.height / d.rows];
    const least = Math.min(wide, high);
    return clamp(shape((x * wide) / least, (y * high) / least, row));
  };

export const PATTERNS: Record<Design["texture"], Pattern> = {
  none: () => 0,
  ribs: (a, _, d) => Math.sqrt(wave(a * d.count)),
  flutes: (a, _, d) => 1 - Math.abs(Math.sin(Math.PI * a * d.count)),
  pleats: (a, _, d) => tent(a * d.count),
  sway: (a, v, d) => Math.sqrt(wave(a * d.count + 0.45 * Math.sin(2 * Math.PI * v * d.rows))),
  chevrons: (a, v, d) => tent(v * d.rows + 0.5 * tent(a * d.count)),
  herringbone: (a, v, d) => tent(v * d.rows + 2 * tent(a * d.count)),
  rings: (_, v, d) => wave(v * d.rows) ** 0.75,
  terraces: (_, v, d) => fract(v * d.rows),
  ripples: (a, v, d) => wave(v * d.rows + 0.35 * Math.sin(2 * Math.PI * a * d.count)),
  diamonds: (a, v, d) => {
    const [x, y] = [a * d.count, (v * d.rows) / 2];
    return Math.min(tent(x + y), tent(x - y));
  },
  lattice: (a, v, d) => {
    const [x, y] = [a * d.count, (v * d.rows) / 2];
    return Math.max(smoothstep(0.6, 0.85, tent(x + y)), smoothstep(0.6, 0.85, tent(x - y)));
  },
  quilt: (a, v, d) => {
    const [x, y] = [a * d.count, (v * d.rows) / 2];
    return Math.sqrt(Math.sqrt(wave(x + y) * wave(x - y)));
  },
  scales: (a, v, d) => {
    // Hanging rounds, each lying on the row below it.
    let most = 0;
    const y = v * d.rows;
    for (const row of [Math.floor(y), Math.floor(y) + 1]) {
      const x = fract(a * d.count + (((row % 2) + 2) % 2) / 2) - 0.5;
      const up = y - row + 1;
      const low = 1 - Math.sqrt(Math.max(0, 1 - 4 * x * x));
      if (up >= low && up < 2) most = Math.max(most, 1 - (up - low) / 2);
    }
    return most;
  },
  bubbles: (a, v, d) => {
    const [x, y] = comb(a, v, d);
    return ball(x, y * 0.87, 0.5);
  },
  dimples: (a, v, d) => {
    const [x, y] = comb(a, v, d);
    return 1 - ball(x, y * 0.87, 0.47);
  },
  studs: (a, v, d) => {
    const x = Math.abs(fract(a * d.count) - 0.5);
    const y = Math.abs(fract(v * d.rows) - 0.5);
    return clamp((0.5 - Math.max(x, y)) * 3.2);
  },
  bricks: (a, v, d) => {
    const [x, y] = staggered(a, v, d);
    return smoothstep(0.5, 0.45, Math.abs(x)) * smoothstep(0.5, 0.4, Math.abs(y));
  },
  weave: (a, v, d) => {
    // Strands that go over one post and behind the next.
    const row = Math.floor(v * d.rows);
    const over = 0.5 + 0.5 * Math.cos(Math.PI * (a * 2 * d.count + row));
    const strand = Math.sqrt(1 - (2 * fract(v * d.rows) - 1) ** 2);
    return Math.max(strand * (0.25 + 0.75 * over), 0.35 * Math.sqrt(wave(a * 2 * d.count)));
  },
  knit: (a, v, d) => {
    // Two leaning strands make one stitch.
    const x = fract(a * d.count) - 0.5;
    const y = fract(v * d.rows - 1.1 * Math.abs(x)) - 0.5;
    return ball((Math.abs(x) - 0.25) * 0.9, y * 0.5, 0.27);
  },
  honeycomb: (a, v, d) => smoothstep(0.72, 0.88, comb(a, v, d)[2]),
  cracks: (a, v, d) => {
    const [first, second] = cells(a * d.count, v * d.rows, d.count, d.seed);
    return smoothstep(0.22, 0.1, second - first);
  },
  pebbles: (a, v, d) => {
    const [first, second] = cells(a * d.count, v * d.rows, d.count, d.seed);
    return Math.sqrt(clamp((second - first) * 1.6));
  },
  // These two are flat faces, made in surface.ts from corners.
  facets: () => 0,
  gem: () => 0,
  bark: (a, v, d) => {
    const bend = 1.5 * noise(a * 6, v * 5, 6, d.seed + 1);
    const n = noise(a * d.count + bend, v * d.rows * 0.5, d.count, d.seed);
    return 0.8 * Math.abs(2 * n - 1) + 0.2 * noise(a * 60, v * 30, 60, d.seed + 2);
  },
  hammered: (a, v, d) => clamp(cells(a * d.count, v * d.rows, d.count, d.seed)[0] ** 2 * 1.6),
  drape: (a, v, d) => {
    const fold = a * d.count + 0.35 * Math.sin(2 * Math.PI * (a * 3 + v * 0.7));
    return wave(fold) * (0.25 + 0.75 * (1 - v));
  },
  leaves: (a, v, d) => {
    // Pointed leaves that overlap, each with a rib in its middle.
    let most = 0;
    const y = v * d.rows;
    for (const row of [Math.floor(y), Math.floor(y) - 1]) {
      const x = Math.abs(fract(a * d.count + (((row % 2) + 2) % 2) / 2) - 0.5);
      const up = (y - row) / 2;
      const wide = 0.52 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * up)) ** 0.8;
      if (x < wide)
        most = Math.max(
          most,
          0.35 + 0.5 * up - 0.3 * (x / wide) ** 2 + smoothstep(0.05, 0, x) * 0.15,
        );
    }
    return clamp(most);
  },
  cactus: (a, v, d) => {
    const x = fract(a * d.count) - 0.5;
    const y = fract(v * d.rows) - 0.5;
    const aspect = (d.height / d.rows / (Math.PI * d.diameter)) * d.count;
    return 0.75 * Math.cos(Math.PI * x) + 0.25 * ball(x, y * aspect, 0.14);
  },
  bamboo: (a, v, d) => {
    const y = fract(v * d.rows);
    const node = Math.max(smoothstep(0.08, 0, y), smoothstep(0.92, 1, y));
    return Math.max(0.55 * Math.sqrt(wave(a * d.count)), node);
  },
  seigaiha: (a, v, d) => {
    // Rows of waves: rings around middles, the lower rows in front.
    const y = v * d.rows;
    for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row++) {
      const x = fract(a * d.count + (((row % 2) + 2) % 2) / 2) - 0.5;
      const r = Math.hypot(2 * x, y - row);
      if (y >= row - 0.01 && r < 1) return wave(r * 3 + 0.5);
    }
    return 0;
  },
  maze: (a, v, d) => {
    // Quarter rounds, turned by chance, that join into paths.
    const [x, y] = [a * d.count, v * d.rows];
    const column = ((Math.floor(x) % d.count) + d.count) % d.count;
    const turned = chance(column, Math.floor(y), d.seed) < 0.5;
    const [s, t] = [turned ? 1 - fract(x) : fract(x), fract(y)];
    const near = Math.min(
      Math.abs(Math.hypot(s, t) - 0.5),
      Math.abs(Math.hypot(1 - s, 1 - t) - 0.5),
    );
    return smoothstep(0.22, 0.12, near);
  },
  stars: (a, v, d) => {
    const [x, y] = staggered(a, v, d);
    const angle = Math.atan2(x, y) / (2 * Math.PI);
    const r = Math.hypot(x, y) * 2;
    return smoothstep(0, 0.18, 0.78 - 0.42 * (1 - tent(angle * 5 + 0.5)) - r);
  },
  happy: face(
    (x, y) =>
      oval(Math.abs(x) - 0.65, y - 0.35, 0.2, 0.28) + arc(x, y + 0.05, 0.6, 0.11, 1) + cheeks(x, y),
  ),
  sleepy: face(
    (x, y) =>
      arc(Math.abs(x) - 0.7, y - 0.45, 0.32, 0.09, 1) +
      arc(x, y + 0.2, 0.25, 0.09, 1) +
      cheeks(x, y),
  ),
  grumpy: face((x, y) => {
    const s = Math.abs(x);
    const brow = s > 0.3 && s < 1.05 ? smoothstep(0.12, 0.06, Math.abs(y - 0.55 - 0.35 * s)) : 0;
    return oval(s - 0.65, y - 0.35, 0.18, 0.2) + brow + arc(x, y + 0.95, 0.5, 0.11, -1);
  }),
  cat: face((x, y) => {
    const s = Math.abs(x);
    const hairs = [-0.18, 0, 0.18].map((slope) =>
      s > 0.75 && s < 1.7 ? smoothstep(0.07, 0.03, Math.abs(y + 0.12 - slope * (s - 0.4))) : 0,
    );
    return (
      oval(s - 0.65, y - 0.4, 0.2, 0.26) +
      oval(x, y, 0.14, 0.1) +
      arc(s - 0.2, y + 0.12, 0.2, 0.07, 1) +
      Math.max(...hairs)
    );
  }),
  kumiko: (a, v, d) => {
    // Triangles, each with bars from its middle to its corners, as in Japanese screens.
    const y = v * d.rows;
    const row = Math.floor(y);
    const t = y - row;
    const f = fract(a * d.count + (row % 2) / 2 - t / 2);
    const three = f < 1 - t ? [1 - t - f, f, t] : [1 - f, f + t - 1, 1 - t];
    const [least = 0, next = 0] = three.sort((p, q) => p - q);
    return smoothstep(0.11, 0.06, Math.min(1.7 * least, 0.9 * (next - least)));
  },
  spots: (a, v, d) => {
    const at = (k: number) => noise(a * d.count * k, v * d.rows * k, d.count * k, d.seed + k);
    return smoothstep(0.53, 0.59, 0.75 * at(1) + 0.25 * at(3));
  },
  terrazzo: (a, v, d) => chip(a, v, d)[0],
  veins: (a, v, d) => {
    // Where noise is just in its middle there are lines without an end.
    const at = (x: number, y: number) =>
      noise(x * d.count, y * d.rows, d.count, d.seed) +
      0.35 * noise(x * d.count * 3, y * d.rows * 3, d.count * 3, d.seed + 5) -
      0.675;
    return line(at, a, v, d);
  },
  contours: (a, v, d) => {
    const at = (x: number, y: number) => 5 * noise(x * d.count, y * d.rows, d.count, d.seed);
    const near = Math.round(at(a, v) - 0.5) + 0.5;
    return line((x, y) => at(x, y) - near, a, v, d);
  },
  vine: (a, v, d) => {
    // A stem that climbs around the pot, with leaves by turns on both sides.
    const wide = Math.PI * d.diameter;
    const each = wide / d.count;
    const z = v * d.height;
    const long = d.height / d.rows;
    const from = a * wide - 0.55 * z - 0.12 * long * Math.sin((2 * Math.PI * z) / (2 * long));
    const x = (fract(from / each + 0.5) - 0.5) * each;
    let most = smoothstep(0.09 * long, 0.05 * long, Math.abs(x) * 0.88);
    const row = Math.floor(z / long);
    for (let k = row - 2; k <= row + 1; k++) {
      const side = k % 2 ? 1 : -1;
      // Along the leaf and across it, from where it leaves the stem.
      const [px, py] = [side * x + side * 0.55 * (z - k * long), z - k * long];
      const [along, across] = [0.8 * px + 0.6 * py, 0.6 * px - 0.8 * py];
      const t = along / (1.35 * long);
      if (t <= 0 || t >= 1) continue;
      const half = 0.36 * long * Math.sin(Math.PI * t ** 0.8);
      const rib = 1 - 0.45 * smoothstep(0.05 * long, 0.02 * long, Math.abs(across));
      most = Math.max(most, smoothstep(half, half - 0.06 * long, Math.abs(across)) * rib);
    }
    return most;
  },
  // Between lines that swing towards each other and away again, scooped out to a narrow edge.
  hollows: (a, v, d) => {
    const x = a * 2 * d.count;
    const swing = 0.4 * Math.cos(Math.PI * v * d.rows);
    const k = Math.round(x);
    const near = [k - 1, k, k + 1].map((i) => Math.abs(x - i - (i % 2 === 0 ? swing : -swing)));
    return 1 - clamp((Math.min(...near) - 0.05) / 0.75) ** 0.6;
  },
  lenses: (a, v, d) => {
    // Ribs that swing towards one neighbour and then towards the other.
    const x = 2 * a * d.count;
    const swing = 0.36 * Math.sin(2 * Math.PI * v * d.rows);
    const at = (k: number) => k + (k % 2 ? -swing : swing);
    let k = Math.floor(x);
    if (x < at(k)) k--;
    else if (x >= at(k + 1)) k++;
    const t = (x - at(k)) / (at(k + 1) - at(k));
    return Math.abs(2 * t - 1) ** 1.6;
  },
  rope: (a, v, d) => {
    const y = fract(v * d.rows);
    const coil = Math.sqrt(1 - (2 * y - 1) ** 2);
    return coil * (0.6 + 0.4 * Math.sqrt(wave(a * d.count + 0.9 * y)));
  },
  craters: (a, v, d) => {
    let much = 0.55 + 0.12 * (noise(a * d.count * 4, v * d.rows * 4, d.count * 4, d.seed) - 0.5);
    for (const [k, high] of [
      [1, 1],
      [2, 0.5],
      [5, 0.25],
    ] as const) {
      const [n, x, y] = [d.count * k, a * d.count * k, v * d.rows * k];
      const [wide, tall] = [(Math.PI * d.diameter) / n, d.height / d.rows / k];
      const [i, j] = [Math.floor(x), Math.floor(y)];
      for (let q = j - 1; q <= j + 1; q++)
        for (let p = i - 1; p <= i + 1; p++) {
          const of = (seed: number) => chance(((p % n) + n) % n, q, d.seed + 31 * k + seed);
          const r = (0.22 + 0.33 * of(1) ** 2) * Math.min(wide, tall);
          const off = Math.hypot(
            (p + 0.2 + 0.6 * of(2) - x) * wide,
            (q + 0.2 + 0.6 * of(3) - y) * tall,
          );
          const t = off / r;
          if (t < 1) much += high * (0.65 * t ** 4 - 0.45);
          else if (t < 1.5) much += high * 0.2 * (1 - 2 * (t - 1)) ** 2;
        }
    }
    return clamp(much);
  },
  thorns: (a, v, d) => {
    const [x, y] = comb(a, v, d);
    // The tip is above the middle, so that it leans out less below.
    const up = y - 0.12;
    return clamp(1 - Math.hypot(x, up * (up > 0 ? 1.15 : 0.7)) / 0.46) ** 1.5;
  },
  stepped: (a, v, d) => {
    const [x, y] = [a * d.count, (v * d.rows) / 2];
    return Math.floor(5 * Math.min(tent(x + y), tent(x - y))) / 4;
  },
  meander: (a, v, d) => {
    // One line that turns in and out again, on a grid of six by six.
    const [x, y] = [6 * fract(a * d.count), 6 * fract(v * d.rows)];
    const lines = [
      ...[0, 6].map((o) => [o, 1, 1 + o, 1]),
      ...[-6, 0, 6].map((o) => [o + 1, 1, o + 1, 5]),
      ...[0, 6].map((o) => [o + 1, 5, o + 5, 5]),
      ...[0, 6].map((o) => [o + 5, 5, o + 5, 3]),
      ...[0, 6].map((o) => [o + 5, 3, o + 3, 3]),
      [-1, 1, 7, 1],
    ];
    let least = 9;
    for (const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] of lines) {
      const dx = Math.max(Math.min(x0, x1) - x, 0, x - Math.max(x0, x1));
      const dy = Math.max(Math.min(y0, y1) - y, 0, y - Math.max(y0, y1));
      least = Math.min(least, Math.max(dx, dy));
    }
    return smoothstep(0.56, 0.4, least);
  },
  calm: face((x, y) => head(x, y)),
  unseen: face((x, y) =>
    // Two hands from below, with the fingers together over the eyes.
    Math.max(head(x, y), hand(Math.abs(x), y, [1.25, -0.35], [0.2, 0.5])),
  ),
  unheard: face((x, y) => Math.max(head(x, y), hand(Math.abs(x), y, [1.5, -0.75], [1.12, 0.6]))),
  unsaid: face((x, y) =>
    Math.max(
      head(x, y),
      hand(x, y, [1.2, -0.95], [-0.45, -0.5]),
      hand(-x, y, [1.2, -1.15], [-0.1, -0.75]) - 0.06,
    ),
  ),
  drawn: (a, v, d) => inkAt(d, a, v),
  hug: face((x, y) => {
    // Both arms hold a heart in front of the belly.
    const s = Math.abs(x);
    const heart = heartAt(x / 0.62, (y + 0.78) / 0.62);
    const arm = limb(s, y, [1.5, -0.3], [1.15, -0.95], [0.5, -0.92], 0.19);
    return Math.max(small(x, y - 0.3), 0.5 * smoothstep(0, 0.3, heart) + 0.3 * heart, arm);
  }),
  cheer: face((x, y) => {
    const arm = limb(Math.abs(x), y, [1.3, -0.75], [1.65, -0.25], [1.6, 0.5], 0.19);
    return Math.max(small(x, y - 0.1), arm);
  }),
  hearts: motif((x, y) => smoothstep(0, 0.35, heartAt(x / 0.42, y / 0.42))),
  paws: motif((x, y) => {
    const s = Math.abs(x);
    return Math.max(
      dome(x / 0.21, (y + 0.13) / 0.17),
      dome((s - 0.1) / 0.075, (y - 0.24) / 0.1),
      dome((s - 0.27) / 0.075, (y - 0.09) / 0.1),
    );
  }),
  mushrooms: motif((x, y) => {
    const cap = y > -0.02 ? dome(x / 0.36, (y + 0.02) / 0.36) : 0;
    const dots = Math.max(
      dome((x + 0.14) / 0.07, (y - 0.09) / 0.07),
      dome((x - 0.15) / 0.06, (y - 0.08) / 0.06),
      dome((x - 0.02) / 0.075, (y - 0.21) / 0.075),
    );
    const stem = y <= -0.02 ? dome(x / (0.11 - 0.12 * (y + 0.02)), (y + 0.02) / 0.4) : 0;
    return Math.max(cap - 0.45 * dots, 0.6 * stem);
  }),
  moons: motif((x, y, row) => {
    // A row of moons, a row of stars with four points.
    if (row % 2)
      return smoothstep(0, 0.12, 0.5 - Math.sqrt(Math.abs(x)) * 0.8 - Math.sqrt(Math.abs(y)) * 0.8);
    return (
      smoothstep(0.4, 0.34, Math.hypot(x, y)) *
      smoothstep(0.3, 0.36, Math.hypot(x - 0.15, y - 0.08))
    );
  }),
  twigs: (a, v, d) => {
    // Layers of thin sticks at angles of their own, each now above, now below the others.
    let most = 0;
    const lean = Math.max(1, Math.round(d.count / 4));
    for (const [k, slope] of [0, lean, -lean, 2 * lean, -2 * lean].entries()) {
      const bend = 1.6 * noise(a * 5, v * 3, 5, d.seed + k);
      const y = fract(v * d.rows + slope * a + bend) * 2 - 1;
      const high = noise(a * d.count, v * d.rows, d.count, d.seed + 11 * k + 5);
      most = Math.max(most, Math.sqrt(1 - y * y) * (0.15 + 0.85 * high));
    }
    return clamp(most);
  },
  grain: (a, v, d) => {
    // Rings of a tree cut lengthwise: long lines that part around knots.
    const n = Math.max(1, Math.round(d.count / 5));
    const field = a * d.count + 5 * noise(a * n, (v * d.rows) / 4, n, d.seed);
    return 0.85 * Math.sqrt(wave(field)) + 0.15 * noise(a * 90, v * 12, 90, d.seed + 3);
  },
};

const hill = (x: number, y: number, w: number, h: number) =>
  Math.exp(-((x / w) ** 2 + (y / h) ** 2));
/** A sleeping face, 0 to 1, about 2 wide and 3 high. */
function head(x: number, y: number): number {
  const s = Math.abs(x);
  const round = Math.sqrt(Math.max(0, 1 - (x / 1.2) ** 2 - ((y + 0.02) / 1.5) ** 2));
  if (round === 0) return 0;
  const long = clamp((0.62 - y) / 0.85);
  const ridge = y < 0.75 && y > -0.35 ? Math.exp(-((x / (0.09 + 0.09 * long)) ** 2)) : 0;
  const nose = ridge * smoothstep(0.75, 0.3, y) * smoothstep(-0.32, -0.2, y) * (0.1 + 0.2 * long);
  const brow = 0.1 * hill(s - 0.48, y - 0.56 + 0.35 * (s - 0.48) ** 2, 0.4, 0.13);
  const socket = 0.12 * hill(s - 0.46, y - 0.3, 0.3, 0.17);
  const lid =
    0.13 * Math.sqrt(Math.max(0, 1 - ((s - 0.47) / 0.27) ** 2 - ((y - 0.24) / 0.17) ** 2));
  const lash = 0.09 * line2(s - 0.47, y - 0.17 - 0.9 * (s - 0.47) ** 2, 0.26, 0.035);
  const wing = 0.07 * hill(s - 0.17, y + 0.2, 0.09, 0.09);
  const bow = 0.05 * Math.cos(Math.min(3, 9 * s));
  const upper = 0.12 * hill(x, y + 0.56 + 0.02 * bow, 0.27, 0.075);
  const lower = 0.14 * hill(x, y + 0.75, 0.22, 0.085);
  const mouth = 0.08 * line2(x, y + 0.65 - 0.25 * s * s, 0.34, 0.03);
  const chin = 0.09 * hill(x, y + 1.12, 0.28, 0.2);
  const cheek = 0.07 * hill(s - 0.62, y + 0.12, 0.3, 0.3);
  const all = nose + brow + lid + wing + upper + lower + chin + cheek - socket - lash - mouth;
  return clamp(0.55 * round ** 0.7 + all * Math.min(1, 2 * round));
}
/** A thin line of half this length, soft at its ends. */
const line2 = (x: number, y: number, half: number, thick: number) =>
  Math.exp(-((y / thick) ** 2)) * smoothstep(half, half * 0.75, Math.abs(x));
/** A hand from its wrist to the tips of its fingers, which lie side by side. */
function hand(x: number, y: number, from: readonly number[], to: readonly number[]): number {
  const [x0 = 0, y0 = 0] = from;
  const [x1 = 0, y1 = 0] = to;
  const long = Math.hypot(x1 - x0, y1 - y0);
  const [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long];
  const [t, side] = [(x - x0) * ux + (y - y0) * uy, (x - x0) * -uy + (y - y0) * ux];
  const pill = (off: number, a: number, b: number, r: number) => {
    const beyond = Math.max(a - t, 0, t - b);
    return Math.sqrt(Math.max(0, 1 - (beyond ** 2 + (side - off) ** 2) / r ** 2));
  };
  const reaches = [0.86, 1, 0.97, 0.8];
  const fingers = reaches.map((r, i) => pill((i - 1.5) * 0.2, 0.3 * long, r * long - 0.1, 0.115));
  const palm = pill(0, -0.5 * long, 0.36 * long, 0.42);
  const most = Math.max(...fingers);
  return Math.max(most > 0 ? 0.72 + 0.28 * most : 0, palm > 0 ? 0.6 + 0.32 * palm ** 0.6 : 0);
}

/** An even line where something is 0, in mm however fast it changes there. */
function line(at: (a: number, v: number) => number, a: number, v: number, d: Design): number {
  const wide = Math.PI * d.diameter;
  const h = 0.3;
  const here = at(a, v);
  const slope = Math.hypot(at(a + h / wide, v) - here, at(a, v + h / d.height) - here) / h;
  return smoothstep(2, 0.9, Math.abs(here) / Math.max(slope, 0.004));
}

/** Broken stone: how much of a chip is there, and which it is, 0 to 1. */
function chip(a: number, v: number, d: Design): [much: number, which: number] {
  const [x, y] = [a * d.count, v * d.rows];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [first, second, which] = [9, 9, 0];
  for (let q = -1; q <= 1; q++)
    for (let p = -1; p <= 1; p++) {
      const column = (((i + p) % d.count) + d.count) % d.count;
      const px = i + p + 0.1 + 0.8 * chance(column, j + q, d.seed);
      const py = j + q + 0.1 + 0.8 * chance(column, j + q, d.seed + 7919);
      const off = Math.hypot(px - x, py - y);
      if (off < first) {
        [first, second] = [off, first];
        which = chance(column, j + q, d.seed + 104729);
      } else if (off < second) second = off;
    }
  // Some places stay free, and no two chips touch.
  if (which < 0.3) return [0, 0];
  const least = 0.18 + 0.3 * fract(which * 37);
  return [smoothstep(least, least + 0.07, second - first), (which - 0.3) / 0.7];
}

/** Which numbers a pattern does not use: it is the same all around, or from the foot to the rim. */
export const ROUND: readonly Design["texture"][] = ["rings", "terraces"];
export const UPRIGHT: readonly Design["texture"][] = ["ribs", "flutes", "pleats", "drape"];
/** Those in which chance has a part. */
export const CHANCE: readonly Design["texture"][] = [
  ...(["cracks", "pebbles", "facets", "bark", "hammered", "maze"] as const),
  ...(["spots", "terrazzo", "veins", "contours", "craters", "twigs", "grain"] as const),
];

/** Whether it is made of flat faces instead of standing out of the wall. */
export const faceted = ({ texture }: Pick<Design, "texture">): boolean =>
  texture === "facets" || texture === "gem";

/**
 * The filaments of a pattern that has several, counted on from its own. Chips never have
 * that of the pot, in which they would not be seen.
 */
export function inks(d: Design): number[] {
  const n = d.filaments.length;
  if (d.texture === "drawn") return inksOf(d.drawing);
  if (d.texture !== "terrazzo") return [0];
  const own = Math.max(0, d.wears.pattern);
  return Array.from({ length: n }, (_, i) => i).filter((i) => (own + i) % n !== d.wears.pot);
}
/** How much of one of them there is at a place. */
export function inked(d: Design, a: number, v: number, ink: number): number {
  if (d.texture === "drawn") return inkAt(d, a, v, ink);
  if (d.texture !== "terrazzo") return PATTERNS[d.texture](a, v, d);
  const all = inks(d);
  const [much, which] = chip(a, v, d);
  return all[Math.min(all.length - 1, Math.floor(which * all.length))] === ink ? much : 0;
}
