// How much of a lamp's light gets through its wall, for the page to tell and to draw.
import { rgbOf } from "../kit/print/colour.ts";
import { filmOf, guessedDistance } from "../kit/print/film.ts";
import type { Filament } from "../engine/filaments.ts";

/** What part of the light comes through so many mm of a filament; of a changing one, where it is the most. */
export const passes = ({ colour, cycle, finish }: Filament, mm: number): number =>
  Math.max(
    ...(cycle.length > 1 ? cycle : [colour]).map((one) => {
      const [r, g, b] = filmOf(rgbOf(one), Math.max(0, mm), guessedDistance(one, finish)).through;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }),
  );
