// The user's filaments, and which part is printed in which of them.
import { FINISHES, type Finish } from "../kit/print/colour.ts";
import type { Part, PartName } from "./build.ts";

export interface Filament {
  /** Empty for one that goes by its number. */
  name: string;
  /** As `#rrggbb`; of one that changes along the spool, the first. */
  colour: string;
  /** The colours along the spool, over and over; empty for a plain one. */
  cycle: readonly string[];
  /** Metres from one colour of the cycle to the next. */
  metres: number;
  finish: Finish;
}
export const plain = (colour: string): Filament => ({
  name: "",
  colour,
  cycle: [],
  metres: 5,
  finish: "matt",
});
/** More colours along a spool than this are not told apart. */
const MOST_COLOURS = 12;
/** For each part the place of its filament in the list. */
export type Wears = Record<PartName, number>;

/** Of a place on the pot that is not printed in a filament of its own. */
export const AS_POT = -1;
export const MOST_FILAMENTS = 16;
export const TERRACOTTA = "#c4694a";
export const CREAM = "#f4efe6";
export const SLATE = "#43484e";
/** What a file has that names none, and a design of the catalogue that brings none. */
export const FILAMENTS: readonly Filament[] = [plain(TERRACOTTA), plain(CREAM)];
/** What one begins with: a pot that stands out from a dark or a light page, and its opposite. */
export const usualOn = (dark: boolean): readonly Filament[] =>
  (dark ? [CREAM, SLATE] : [SLATE, CREAM]).map(plain);
export const sameFilaments = (a: readonly Filament[], b: readonly Filament[]): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
/** All that one can begin with. */
export const USUAL = [FILAMENTS, usualOn(true), usualOn(false)] as const;
/** Whether nobody has touched these, not even a name or a price. */
export const isUsual = (all: readonly Filament[]): boolean =>
  USUAL.some((one) => sameFilaments(one, all));
export const WEARS: Readonly<Wears> = {
  ...{ pot: 0, side: 0, tray: 0, saucer: 0, legs: 0, inner: 0 },
  ...{ insert: 0, stand: 0, cup: 0, dipstick: 0 },
  // They have a part of their own to be seen.
  ...{ picture: 1, text: 1, stripes: 1 },
  ...{ pattern: AS_POT, rim: AS_POT, foot: AS_POT, inside: AS_POT },
};

/** Filaments from anywhere; the usual ones where there is none that can be. */
export function toFilaments(from: unknown): Filament[] {
  const all = Array.isArray(from) ? (from as unknown[]) : [];
  const out = all.slice(0, MOST_FILAMENTS).flatMap((one): Filament[] => {
    const { name, colour, cycle, metres, finish } = (one ?? {}) as Record<string, unknown>;
    const isColour = (v: unknown): v is string =>
      typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
    if (!isColour(colour)) return [];
    const turns = (Array.isArray(cycle) ? (cycle as unknown[]) : []).filter(isColour);
    const long = typeof metres === "number" && Number.isFinite(metres) ? metres : 5;
    return [
      {
        name: typeof name === "string" ? name.trim().slice(0, 60) : "",
        colour: colour.toLowerCase(),
        cycle: turns.length > 1 ? turns.slice(0, MOST_COLOURS).map((c) => c.toLowerCase()) : [],
        metres: Math.min(100, Math.max(0.1, long)),
        finish: FINISHES.find((f) => f === finish) ?? "matt",
      },
    ];
  });
  return out.length > 0 ? out : FILAMENTS.map((f) => ({ ...f }));
}

export function toWears(from: unknown, count: number): Wears {
  const raw = (typeof from === "object" && from !== null ? from : {}) as Record<string, unknown>;
  const out = { ...WEARS };
  for (const part of Object.keys(WEARS) as PartName[]) {
    const v = raw[part];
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
