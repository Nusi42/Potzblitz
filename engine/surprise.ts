// A design by chance: the traits of several of the catalogue in one.
import { FACES, LIMITS, settled, type Design } from "./design.ts";
import { inLamp } from "./lamp.ts";
import { lamps, pots } from "./lamps.ts";
import { shell } from "./shell.ts";

/** More of the outside leaning out than this may need supports. */
export const STEEP = 0.12;
const TRIES = 12;
/** So much less room a lamp can have, in mm, than it seems to in the large triangles here. */
const COARSE = 3;

/** What is deeper, in mm, is dark in a lamp, over whatever shape chance brings below it. */
const SHALLOW = 2;

/**
 * `chance` gives a number from 0 to below 1, another one each time; `light` asks for a lamp, for a
 * light as `wide` as the user said, in mm, or else as the design says.
 */
export function surprise(chance: () => number, light = false, wide?: number): Design {
  const all = (light ? lamps() : pots()).map((s) => s.design);
  let best: Design | undefined;
  let least = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const design = mixed(all, chance);
    const as = settled(design);
    const made = shell(as, Math.max(design.diameter, design.height) / 40);
    // A lamp without room for its light is worse than one that needs supports.
    const wrong =
      made.steep + (light && inLamp(as, made).room - COARSE < (wide ?? design.lightWide) ? 1 : 0);
    if (wrong < least) [best, least] = [design, wrong];
    if (wrong <= STEEP / 2) break;
  }
  return best ?? mixed(all, chance);
}

function mixed(designs: readonly Design[], chance: () => number): Design {
  const from = (works: (d: Design) => boolean = () => true): Design => {
    const all = designs.filter(works);
    const one = all[Math.floor(chance() * all.length)] ?? designs[0];
    if (!one) throw new Error("no designs");
    return one;
  };
  const often = (part: number) => chance() < part;
  const body = from();
  const { section, sides, sharp, morph } = from(
    often(0.5) ? (d) => d.section !== "round" : undefined,
  );
  const { rim, rimCount, rimHeight } = from(often(0.25) ? (d) => d.rim !== "flat" : undefined);
  // Arches leave little of a wall to shine.
  const open = from((d) => (d.open !== "none") === often(0.1) && !(d.light && d.open === "arches"));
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
    depth: section === "round" && !body.light ? skin.depth : Math.min(skin.depth, SHALLOW),
    // A skin behind the openings needs a thicker wall than most lamps have.
    lightWall: open.openSkin > 0 ? Math.max(body.lightWall, open.lightWall) : body.lightWall,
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
