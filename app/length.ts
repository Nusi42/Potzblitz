// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { formatLength, roughLength, roughSize } from "../kit/print/lengths.ts";
import { browserStore } from "../kit/work/database.ts";
import { ownUnit } from "../kit/work/unit.ts";

/** Who has used this before the unit followed the country has seen millimetres. */
const before =
  Object.keys(localStorage).some((key) => key.startsWith("Potzblitz.")) ||
  (await browserStore("Potzblitz").kept("design")) !== undefined;
/** What shows lengths, and has to do it anew in another unit. */
const shown: (() => void)[] = [];
export const onUnit = (show: () => void): void => {
  shown.push(show);
};
export const ownLengths = ownUnit("Potzblitz.unit", {
  before: before ? "mm" : undefined,
  changed: () => {
    for (const show of shown) show();
  },
});
export const unit = ownLengths.get;

/** A length to read beside a drawing. */
export const long = (mm: number): string => roughLength(mm, unit()).replace(" ", "\u00a0");
/** A length as exact as a printer is. */
export const exactly = (mm: number): string => `${formatLength(mm, unit())}\u00a0${unit()}`;
/** Several, such as width and depth, with the unit once. */
export const sizes = (all: readonly number[]): string =>
  roughSize(all, unit()).replace(/ (?=\w+$)/, "\u00a0");
