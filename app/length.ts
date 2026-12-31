// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { formatLength, roughLength, type LengthUnit } from "../kit/print/lengths.ts";
import { keep, kept } from "../kit/work/store.ts";

const STORED = "Potzblitz.unit";
let chosen: LengthUnit = kept(STORED) === "in" ? "in" : "mm";

export const unit = (): LengthUnit => chosen;
export function useUnit(to: LengthUnit): void {
  chosen = to;
  keep(STORED, to);
}

/** A length to read beside a drawing. */
export const long = (mm: number): string => roughLength(mm, chosen).replace(" ", "\u00a0");
/** A length as exact as a printer is. */
export const exactly = (mm: number): string => `${formatLength(mm, chosen)}\u00a0${chosen}`;
/** Several, such as width and depth, with the unit once. */
export const sizes = (all: readonly number[]): string =>
  `${all.map((mm) => parseFloat(roughLength(mm, chosen))).join(" × ")}\u00a0${chosen}`;
