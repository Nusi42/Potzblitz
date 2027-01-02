// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { browserStore } from "../kit/work/database.ts";
import { visited } from "../kit/work/store.ts";
import { ownLengths } from "../kit/work/unit.ts";

/** Who has used this before the unit followed the country has seen millimetres. */
const before =
  visited("Potsblitz.") || (await browserStore("Potsblitz").kept("design")) !== undefined;
export const {
  unit: ownUnit,
  onUnit,
  rough: long,
  exact: exactly,
  sizes,
} = ownLengths("Potsblitz.unit", { before: before ? "mm" : undefined });
export const unit = ownUnit.get;
