// Lengths as the user wants them: the designs hold millimetres, whatever is shown.
import { ownLengths, unitBefore } from "../kit/work/unit.ts";

export const {
  unit: ownUnit,
  onUnit,
  rough: long,
  exact: exactly,
  sizes,
} = ownLengths("Potsblitz.unit", { before: await unitBefore("Potsblitz", "design") });
export const unit = ownUnit.get;
