// The design file, which is also what the browser keeps: how it is written and read. The rules
// are in kit/docs/working-rules.md.
import { toDesign, type Design } from "../engine/design.ts";
import { leftOut, saved, type Step } from "../kit/work/saved.ts";

export const PROGRAM = "Potzblitz";
type Raw = Readonly<Record<string, unknown>>;
/** From format 1 to 2, from 2 to 3 and so on; never changed once released. */
const STEPS: readonly Step<Raw>[] = [];

export function designFile(version: string) {
  const file = saved({
    program: PROGRAM,
    version,
    steps: STEPS,
    read: ({ design }) => {
      if (typeof design !== "object" || design === null)
        throw new Error("This file holds no design of this program.");
      const taken = toDesign(design);
      return { design: taken, lost: leftOut(design as Raw, taken) };
    },
  });
  return {
    write: (design: Design) => ({ ...file.header(), design }),
    /** The design of what is in a file, and the names of what it does not take over. */
    read: (raw: unknown) => file.open(raw, raw as Raw),
  };
}
