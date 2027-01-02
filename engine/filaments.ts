// The user's filaments, and which part is printed in which of them.
import { USUAL_LIT, usualFilaments } from "../kit/print/colour.ts";
import { AS_OBJECT, filamentsIn, type Filament } from "../kit/work/filaments.ts";
import { record } from "../kit/work/read.ts";
import type { Part, PartName } from "./build.ts";

export type { Filament };
export const plain = (colour: string): Filament => ({
  name: "",
  colour,
  cycle: [],
  metres: 5,
  finish: "matt",
});
/** For each part the place of its filament in the list. */
export type Wears = Record<PartName, number>;

/** Of a place on the pot that is not printed in a filament of its own. */
export const AS_POT = AS_OBJECT;
export const TERRACOTTA = "#c4694a";
export const CREAM = "#f4efe6";
/** What a file has that names none, and a design of the catalogue that brings none. */
export const FILAMENTS: readonly Filament[] = [plain(TERRACOTTA), plain(CREAM)];
/**
 * What one begins with: a pot that stands out from a dark or a light page, and its opposite. For a
 * lamp it is one that lets the light through, and a dark one for what is seen against it.
 */
export const usualOn = (dark: boolean, light: boolean): readonly Filament[] =>
  light
    ? USUAL_LIT.map((its) => ({ ...plain(its.colour), ...its }))
    : usualFilaments(dark).map(plain);
export const WEARS: Readonly<Wears> = {
  ...{ pot: 0, side: 0, tray: 0, saucer: 0, legs: 0, inner: 0 },
  ...{ insert: 0, stand: 0, cup: 0, float: 0, dipstick: 0 },
  // They have a part of their own to be seen.
  ...{ picture: 1, text: 1, stripes: 1 },
  ...{ pattern: AS_POT, rim: AS_POT, foot: AS_POT, inside: AS_POT },
};

/** Filaments from anywhere; the usual ones where there is none that can be. */
export function toFilaments(from: unknown): Filament[] {
  const out = filamentsIn(from, { capitals: true, trimmed: true, plain });
  return out.length > 0 ? out : FILAMENTS.map((f) => ({ ...f }));
}

export function toWears(from: unknown, count: number): Wears {
  const raw = record(from);
  const out = { ...WEARS };
  for (const part of Object.keys(WEARS) as PartName[]) {
    // Before there was a float its stem was a dipstick by itself.
    const v = raw[part] ?? (part === "float" ? raw.dipstick : undefined);
    const least = Math.min(0, WEARS[part]);
    if (typeof v === "number" && Number.isInteger(v) && v >= least) out[part] = v;
    if (out[part] >= count) out[part] = least;
  }
  return out;
}

/** What each part is printed in: those of the list first, then the other colours of a picture. */
export function worn(
  parts: readonly Pick<Part, "name" | "colour" | "turn" | "zone">[],
  { filaments, wears }: { filaments: readonly Filament[]; wears: Wears },
): { all: Filament[]; of: number[] } {
  const all = [...filaments];
  const of = parts.map(({ name, zone, colour, turn = 0 }) => {
    if (colour === undefined) return (Math.max(0, wears[zone ?? name]) + turn) % filaments.length;
    const at = all.findIndex((f) => f.colour === colour);
    return at >= 0 ? at : all.push(plain(colour)) - 1;
  });
  return { all, of };
}
