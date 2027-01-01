// Where a design names filaments, for the rules of kit/work/filaments.ts: what happens to it when
// one is deleted, when the usual list comes back, and when everything goes into one.
import { inOne, type Holder, type Use } from "../kit/work/filaments.ts";
import type { Design } from "./design.ts";
import { inksOf } from "./drawing.ts";
import { AS_POT, type Filament } from "./filaments.ts";
import { hasOwn, isRaised, lookOf, type Mark } from "./marks.ts";

/** What is printed beside the pot or joined to it: always in one of the list. */
const BESIDE = [
  ...(["side", "tray", "saucer", "legs", "inner"] as const),
  ...(["insert", "stand", "cup", "float", "dipstick"] as const),
];

/** The same without places on the pot in filaments of their own. A flush pattern stands out. */
export const plainPot = (d: Design): Design => ({
  ...d,
  wears: { ...d.wears, pattern: AS_POT, rim: AS_POT, foot: AS_POT, inside: AS_POT },
  ...{ stripes: "none", stripesInTurn: false, inlaid: false },
});
/** A picture that is not split into colours. */
const whole = (m: Mark): Mark =>
  m.convert === "colours" ? { ...m, convert: "shape", look: lookOf(isRaised(m.look), false) } : m;

export const wearing: Holder<Design, Filament> = {
  list: (d) => d.filaments,
  put: (d, list, to) => {
    const had = d.filaments.length;
    const wears = { ...d.wears };
    wears.pot = to({ at: wears.pot, object: true }).at;
    for (const part of BESIDE) wears[part] = to({ at: wears[part], named: true }).at;
    for (const zone of ["rim", "foot", "inside"] as const) wears[zone] = to({ at: wears[zone] }).at;
    /** Where one is now that is seen only by its colour; undefined where it would not be. */
    const seen = (use: Use) => {
      const { at, flush } = to(use);
      return at < 0 || flush === false ? undefined : at;
    };

    const mark = (which: "picture" | "text"): Mark => {
      const m = d[which];
      const at = wears[which];
      // One in several colours has those of the list, and none of its own.
      if (!hasOwn(m.look) || (which === "picture" && m.convert === "colours")) {
        wears[which] = to({ at, named: true }).at;
        return m;
      }
      const own = seen({ at, ...(!isRaised(m.look) && { flush: true }) });
      wears[which] = own ?? wears.pot;
      return own === undefined ? { ...m, look: lookOf(isRaised(m.look), false) } : m;
    };
    const marks = { picture: mark("picture"), text: mark("text") };

    const from = wears.pattern;
    const flat = d.inlaid && from >= 0 && had > 1;
    // The inks of a drawing are counted on from the filament of the pattern.
    const own = from >= 0 && had > 1 ? inksOf(d.drawing) : [];
    const inks = d.texture === "drawn" ? own : [];
    // One that is not shown decides nothing, but keeps its colours in a longer or shorter list.
    const hidden = d.texture !== "drawn" && list.length > 1 && list.length !== had ? own : [];
    // Chips have every filament but that of the pot, so they are seen as long as there is one.
    const several = d.texture === "terrazzo" || inks.some((ink) => ink > 0);
    const byInk = several || inks.length > 0;
    const pattern = to({
      at: from,
      ...(from >= 0 && several && { named: true }),
      ...(flat && !byInk && { flush: true }),
    });
    wears.pattern = pattern.at;
    let inlaid = d.inlaid && pattern.flush !== false;
    const now = wears.pattern >= 0 ? wears.pattern : wears.pot;
    const count = Math.max(1, list.length);
    const moved = new Map<number, number>();
    for (const ink of [...inks, ...hidden]) {
      const at = (from + ink) % had;
      // What was in the filament of the pot before is no less seen than it was.
      const isSeen = flat && inks.length > 0 && at !== d.wears.pot;
      const back = to({ at, named: true, ...(isSeen && { flush: true }) });
      if (back.flush === false) inlaid = false;
      if (back.at !== at || now !== from || count !== had)
        moved.set(ink, (((back.at - now) % count) + count) % count);
    }
    const drawing = d.drawing.map((s) => {
      const ink = s.tool === "eraser" ? undefined : moved.get(s.ink);
      return ink === undefined ? s : { ...s, ink };
    });

    let { stripes } = d;
    if (stripes === "none" || d.stripesInTurn || had < 2)
      wears.stripes = to({ at: wears.stripes, named: true }).at;
    else {
      const own = seen({ at: wears.stripes, flush: true });
      wears.stripes = own ?? wears.pot;
      if (own === undefined) stripes = "none";
    }
    const out = { ...d, ...marks, filaments: [...list], wears, inlaid, drawing, stripes };
    if (list.length > 1 || had < 2) return out;
    // With one left nothing can be split into those of the list.
    const { picture } = out;
    return {
      ...plainPot(out),
      picture: picture.colourFrom === "filaments" ? whole(picture) : picture,
    };
  },
  one: (d) => ({ ...plainPot(d), picture: whole(d.picture), text: whole(d.text) }),
};

/** The same pot in one filament. What was flush is engraved or stands out, so it is still seen. */
export const plainly = (d: Design): Design => inOne(wearing, d);
