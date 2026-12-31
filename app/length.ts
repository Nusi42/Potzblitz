// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { formatLength, roughLength, roughSize } from "../kit/print/lengths.ts";
import { ownUnit } from "../kit/work/unit.ts";

const own = ownUnit("Potzblitz.unit");
export const unit = own.get;
export const useUnit = own.put;

/** A length to read beside a drawing. */
export const long = (mm: number): string => roughLength(mm, unit()).replace(" ", "\u00a0");
/** A length as exact as a printer is. */
export const exactly = (mm: number): string => `${formatLength(mm, unit())}\u00a0${unit()}`;
/** Several, such as width and depth, with the unit once. */
export const sizes = (all: readonly number[]): string =>
  roughSize(all, unit()).replace(/ (?=\w+$)/, "\u00a0");
