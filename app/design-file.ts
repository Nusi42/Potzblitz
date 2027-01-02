// The design file, which is also what the browser keeps: how it is written and read. The rules
// are in kit/docs/working-rules.md.
import { toDesign, type Design } from "../engine/design.ts";
import { grouped } from "../engine/group.ts";
import { lightNeeds, named } from "../engine/lamps.ts";
import { PROGRAM } from "../engine/program.ts";
import { leftOut, saved, type Step } from "../kit/work/saved.ts";

/** What files up to 1.3.1 say, when the program was still written like the German word. */
const BEFORE = "Potzblitz";
type Raw = Readonly<Record<string, unknown>>;
/** From format 1 to 2, from 2 to 3 and so on; never changed once released. */
const STEPS: readonly Step<Raw>[] = [];

/**
 * Up to 1.1 only round pots had others around them; any other kept the number without them, and
 * still looks like that. Files since then have every setting, `moatHigh` too.
 */
const asThen = (design: Raw): Raw =>
  !("moatHigh" in design) && design.section !== "round" && grouped(toDesign(design))
    ? { ...design, around: 0 }
    : design;

/**
 * A file from before there were lamps does not say what its pot needs to be one. A design of the
 * catalogue knows; as long as no light is inside, that changes nothing.
 */
const lightable = (meant: Raw, taken: Design): Design => {
  const own = "light" in meant ? undefined : named(taken.style, false);
  return own ? { ...taken, ...lightNeeds(own) } : taken;
};

export function designFile(version: string) {
  const file = saved({
    program: PROGRAM,
    version,
    steps: STEPS,
    read: ({ design }) => {
      if (typeof design !== "object" || design === null)
        throw new Error("This file holds no design of this program.");
      const meant = asThen(design as Raw);
      const taken = toDesign(meant);
      return { design: lightable(meant, taken), lost: leftOut(meant, taken) };
    },
  });
  return {
    write: (design: Design) => ({ ...file.header(), design }),
    /** The design of what is in a file, and the names of what it does not take over. */
    read: (raw: unknown) => {
      const its = raw as Raw | null;
      return file.open(its?.program === BEFORE ? { ...its, program: PROGRAM } : raw, raw as Raw);
    },
  };
}
