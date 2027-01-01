// A design by chance: the traits of several of the catalogue in one.
import { CATALOGUE } from "./catalogue.ts";
import { FACES, LIMITS, type Design } from "./design.ts";
import { shell } from "./shell.ts";

/** More of the outside leaning out than this may need supports. */
export const STEEP = 0.12;
const TRIES = 12;

/** `chance` gives a number from 0 to below 1, another one each time. */
export function surprise(chance: () => number): Design {
  let best: Design | undefined;
  let least = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const design = mixed(chance);
    const { steep } = shell(design, Math.max(design.diameter, design.height) / 40);
    if (steep < least) [best, least] = [design, steep];
    if (steep <= STEEP / 2) break;
  }
  return best ?? mixed(chance);
}

function mixed(chance: () => number): Design {
  const from = (works: (d: Design) => boolean = () => true): Design => {
    const all = CATALOGUE.filter((s) => works(s.design));
    const one = all[Math.floor(chance() * all.length)] ?? CATALOGUE[0];
    if (!one) throw new Error("no designs");
    return one.design;
  };
  const often = (part: number) => chance() < part;
  const body = from();
  const { section, sides, sharp, morph } = from(
    often(0.5) ? (d) => d.section !== "round" : undefined,
  );
  const { rim, rimCount, rimHeight } = from(often(0.25) ? (d) => d.rim !== "flat" : undefined);
  const open = from((d) => (d.open !== "none") === often(0.1));
  // A face needs a round wall, and openings one without a pattern.
  const plain = open.open !== "none" || (section !== "round" && often(0.3));
  const face = (d: Design) => FACES.includes(d.texture);
  const skin = from((d) =>
    plain ? d.texture === "none" : d.texture !== "none" && (section === "round" || !face(d)),
  );
  const { texture, count, rows, plain: foot, inlaid } = skin;
  const { drawing, repeat, shift, strands, gap, leftwards, drawUp, drawAround } = skin;
  const { plainTilt, patternBelow, patternWide, patternAround, rest, restCount, restRows } = skin;
  return {
    ...body,
    ...{ section, sides, sharp, morph, rim, rimCount, rimHeight },
    ...{ texture, count, rows, plain: foot, inlaid },
    ...{ drawing, repeat, shift, strands, gap, leftwards, drawUp, drawAround },
    ...{ plainTilt, patternBelow, patternWide, patternAround, rest, restCount, restRows },
    // Two strong shapes over each other are a mess.
    depth: section === "round" ? skin.depth : Math.min(skin.depth, 2),
    seed: 1 + Math.floor(chance() * LIMITS.seed[1]),
    twist: face(skin) ? 0 : from().twist,
    ...{ open: open.open, openCount: open.openCount, openRows: open.openRows, bar: open.bar },
    ...{ openNarrow: open.openNarrow, openSkin: open.openSkin },
    ...{ arches: open.arches, archWide: open.archWide, archDeep: open.archDeep },
    innerUp: open.innerUp,
    openWithin: false,
    around: 0,
    style: "",
  };
}
