// Chance that comes out the same every time: a design is the same solid everywhere.
import { eased } from "../kit/print/numbers.ts";

/** 0 to 1 for a place in a grid. */
export function chance(x: number, y: number, seed: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Smooth noise, 0 to 1, that repeats after `around` in x. */
export function noise(x: number, y: number, around: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [eased(x - i), eased(y - j)];
  const at = (a: number, b: number) => chance(wrap(i + a, around), j + b, seed);
  return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
}

/** The distances to the nearest and the second nearest of points strewn over a grid. */
export function cells(x: number, y: number, around: number, seed: number): [number, number] {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [first, second] = [9, 9];
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const column = wrap(i + a, around);
      const px = i + a + 0.15 + 0.7 * chance(column, j + b, seed);
      const py = j + b + 0.15 + 0.7 * chance(column, j + b, seed + 7919);
      const d = Math.hypot(px - x, py - y);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
  return [first, second];
}
