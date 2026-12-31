// Drawings that designs of the catalogue come with, made of the same strokes as a user's.
import type { Stroke } from "./drawing.ts";
import { TURN } from "./turn.ts";

const line = (tool: Stroke["tool"], size: number, ink: number, ...at: number[]): Stroke => ({
  ...{ tool, size, ink, at },
});
/** Places along a curve, `t` from 0 to 1. */
const along = (n: number, at: (t: number) => readonly [number, number]): number[] =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n))
    .flat()
    .map(Math.round);
const brush = (size: number, ink: number, ...at: number[]) => line("brush", size, ink, ...at);

/** A rolled up end around a middle. */
const curl = (x: number, y: number, r: number, from: number, turns: number) =>
  along(28, (t) => {
    const w = TURN * (from + turns * t);
    const out = r * (1 - 0.85 * t);
    return [x + out * Math.cos(w), y + out * Math.sin(w)];
  });
/** A leaf of one broad stroke that ends thin. */
const leaf = (x: number, y: number, w: number, long: number, size: number, ink: number) =>
  [0, 0.3, 0.6].map((from, i) =>
    brush(
      size * ([0.55, 1, 0.6][i] ?? 1),
      ink,
      ...along(3, (t) => {
        const out = long * (from + 0.35 * t);
        return [x + out * Math.cos(TURN * w), y + out * Math.sin(TURN * w)];
      }),
    ),
  );

export const DRAWINGS = {
  /** Waves of an S that roll up at both ends. */
  scrolls: [
    brush(34, 0, ...along(24, (t) => [1000 * t, 500 + 230 * Math.sin(TURN * t)])),
    brush(30, 0, ...curl(270, 420, 190, 0.2, 1.3)),
    brush(30, 0, ...curl(770, 580, 190, 0.7, 1.3)),
    ...leaf(480, 520, 0.12, 260, 46, 0),
    ...leaf(980, 480, 0.62, 260, 46, 0),
  ],
  blossoms: [
    ...[0, 1, 2, 3, 4].map((i) => {
      const w = TURN * (i / 5 + 0.05);
      return brush(105, 0, 500 + 160 * Math.cos(w), 520 + 160 * Math.sin(w));
    }),
    line("eraser", 62, 0, 500, 520),
    brush(52, 1, 500, 520),
  ],
  garland: [
    brush(26, 0, ...along(24, (t) => [1000 * t, 500 + 110 * Math.sin(TURN * t)])),
    ...leaf(250, 610, 0.2, 280, 62, 0),
    ...leaf(750, 390, 0.7, 280, 62, 0),
    brush(58, 1, 520, 700),
    brush(58, 1, 20, 300),
  ],
  splashes: [
    line("spray", 330, 0, 300, 650, 420, 560),
    line("spray", 260, 1, 750, 300, 640, 420),
    brush(60, 0, 330, 610),
    brush(38, 1, 720, 330),
    brush(26, 0, 160, 200),
  ],
  dashes: [
    brush(48, 0, 120, 180, 380, 330),
    brush(48, 1, 560, 520, 820, 420),
    brush(48, 0, 180, 760, 400, 860),
    brush(48, 1, 700, 900, 880, 780),
  ],
  confetti: [
    brush(42, 0, 150, 200, 260, 260),
    brush(42, 1, 600, 130, 640, 250),
    brush(42, 2, 400, 480, 520, 450),
    brush(42, 0, 830, 520, 900, 630),
    brush(42, 1, 170, 720, 280, 690),
    brush(42, 2, 640, 840, 760, 890),
  ],
  fish: [
    brush(120, 0, 400, 500, 480, 500),
    brush(85, 0, 300, 500, 580, 500),
    brush(45, 0, 580, 500, 700, 500),
    brush(40, 0, 700, 500, 830, 630),
    brush(40, 0, 700, 500, 830, 370),
    line("eraser", 30, 0, 330, 545),
  ],
  branch: [
    brush(42, 0, 0, 0, 180, 260, 300, 340, 560, 620, 760, 700, 1000, 1000),
    brush(30, 0, 300, 340, 260, 620, 330, 760),
    brush(30, 0, 560, 620, 760, 480, 820, 330),
    ...(
      [
        [330, 790],
        [240, 560],
        [830, 300],
        [700, 520],
        [560, 700],
      ] as const
    ).map(([x, y]) => brush(85, 1, x, y)),
  ],
  loops: [
    brush(
      45,
      0,
      ...along(48, (t) => [1000 * t + 260 * Math.sin(TURN * t), 500 - 300 * Math.cos(TURN * t)]),
    ),
  ],
  brushwork: [
    brush(120, 0, 120, 620, 420, 700, 800, 560),
    brush(75, 0, 220, 380, 640, 330),
    line("eraser", 20, 0, 100, 650, 420, 735, 820, 590),
    line("spray", 160, 0, 850, 540, 930, 500),
  ],
  ferns: [
    brush(20, 0, ...along(12, (t) => [500 + 60 * Math.sin(3 * t), 60 + 880 * t])),
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
      const [t, long] = [0.12 + 0.14 * i, 330 - 42 * i];
      const [x, y] = [500 + 60 * Math.sin(3 * t), 60 + 880 * t];
      return [...leaf(x, y, 0.09, long, 34, 0), ...leaf(x, y, 0.41, long, 34, 0)];
    }),
  ],
} satisfies Record<string, Stroke[]>;
