// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { browserStore } from "../kit/work/database.ts";
import { visited } from "../kit/work/store.ts";
import { ownLengths } from "../kit/work/unit.ts";

/** Who has used this before the unit followed the country has seen millimetres. */
const before =
  visited("Potzblitz.") || (await browserStore("Potzblitz").kept("design")) !== undefined;
export const {
  unit: ownUnit,
  onUnit,
  rough: long,
  exact: exactly,
  sizes,
} = ownLengths("Potzblitz.unit", { before: before ? "mm" : undefined });
export const unit = ownUnit.get;
