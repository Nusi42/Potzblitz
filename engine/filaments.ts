// The user's filaments, and which part is printed in which of them.
import type { Part, PartName } from "./build.ts";

export interface Filament {
  /** Empty for one that goes by its number. */
  name: string;
  /** As `#rrggbb`. */
  colour: string;
}
/** For each part the place of its filament in the list. */
export type Wears = Record<PartName, number>;

export const MOST_FILAMENTS = 16;
export const TERRACOTTA = "#e8743b";
export const CREAM = "#f4efe6";
export const FILAMENTS: readonly Filament[] = [
  { name: "", colour: TERRACOTTA },
  { name: "", colour: CREAM },
];
export const WEARS: Readonly<Wears> = {
  ...{ pot: 0, tray: 0, saucer: 0, legs: 0, inner: 0 },
  ...{ insert: 0, stand: 0, cup: 0, dipstick: 0 },
  // They have a part of their own to be seen.
  ...{ picture: 1, text: 1 },
};

/** Filaments from anywhere; the usual ones where there is none that can be. */
export function toFilaments(from: unknown): Filament[] {
  const all = Array.isArray(from) ? (from as unknown[]) : [];
  const out = all.slice(0, MOST_FILAMENTS).flatMap((one): Filament[] => {
    const { name, colour } = (one ?? {}) as Record<string, unknown>;
    if (typeof colour !== "string" || !/^#[0-9a-f]{6}$/i.test(colour)) return [];
    return [
      {
        name: typeof name === "string" ? name.trim().slice(0, 60) : "",
        colour: colour.toLowerCase(),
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
    if (typeof v === "number" && Number.isInteger(v) && v >= 0) out[part] = v;
    if (out[part] >= count) out[part] = 0;
  }
  return out;
}

/** What each part is printed in: those of the list first, then the other colours of a picture. */
export function worn(
  parts: readonly Pick<Part, "name" | "colour">[],
  { filaments, wears }: { filaments: readonly Filament[]; wears: Wears },
): { all: Filament[]; of: number[] } {
  const all = [...filaments];
  const of = parts.map(({ name, colour }) => {
    if (colour === undefined) return wears[name];
    const at = all.findIndex((f) => f.colour === colour);
    return at >= 0 ? at : all.push({ name: "", colour }) - 1;
  });
  return { all, of };
}
