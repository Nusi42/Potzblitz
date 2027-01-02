// What a design of the catalogue changes, and what stays as the user has it.
import { CATALOGUE } from "../engine/catalogue.ts";
import { DEFAULTS, type Design } from "../engine/design.ts";
import { LAMPS } from "../engine/lamps.ts";
import {
  AS_POT,
  FILAMENTS,
  sameFilaments,
  type Filament,
  type Wears,
} from "../engine/filaments.ts";
import { ZONES } from "../engine/zones.ts";
import { same } from "../kit/work/saved.ts";

const pick = <K extends keyof Design>(d: Design, keys: readonly K[]): Pick<Design, K> =>
  Object.fromEntries(keys.map((k) => [k, d[k]])) as Pick<Design, K>;

/** What the pot is for and how it is printed. */
const KEPT = [
  ...["light", "notch", "notchWide", "notchAround"],
  ...[
    "name",
    "use",
    "material",
    "aroundPlay",
    "hangCount",
    "hangHole",
    "hangBelow",
    "hangStrong",
    "wall",
    "floor",
    "solid",
  ],
  ...["picture", "text", "tubes", "tubeWidth", "legs", "legCount", "legHeight"],
] as readonly (keyof Design)[];
/** How it is watered: a few designs bring what they need. */
const brings = (d: Design) => d.water === "wrap" || d.water === "moat" || d.around > 0;
/** What can be left for it. */
const WATERING = ["water", "reservoir", "overflow", "floatOf", "moatHigh"] as const;
/** The tray that wraps around a pot is a part of its look, and goes with any watering it can. */
const WRAP = [
  ...(["cover", "trayHigh", "trayPattern", "wrapEdge", "wrapLow", "wrapWaves"] as const),
  ...(["wrapTurn", "wrapFlare", "wrapThick"] as const),
] as const;
const USUAL = { ...pick(DEFAULTS, WATERING), water: "saucer" as const };
/** Where on the pot its filaments are. */
const PLACES = [
  ...["rimZone", "footZone", "zoneEdge", "zoneWaves", "zoneTilt", "inlaid"],
  ...["stripes", "stripesInTurn", "stripeCount", "stripeRows", "stripeWide", "stripeTurns"],
  "stripeAround",
] as readonly (keyof Design)[];

const zonesOf = ({ wears }: Design) => [wears.pot, ...ZONES.map((zone) => wears[zone])];
/** Whether the places are as a design has them. */
const asIn = (d: Design, one: Design) =>
  same(pick(d, PLACES), pick(one, PLACES)) && same(zonesOf(d), zonesOf(one));

/** Whether a design is more than one filament. */
export const coloured = (d: Design): boolean =>
  d.stripes !== "none" || ZONES.some((zone) => zone !== "stripes" && d.wears[zone] > AS_POT);

/** Whether a design of the catalogue brings none, and so takes the usual ones. */
const bringsNone = ({ filaments }: Design) => sameFilaments(filaments, FILAMENTS);
/** Whether these are filaments that a design brought, not those the user has set. */
const brought = (filaments: readonly Filament[]): boolean =>
  [...LAMPS, ...CATALOGUE].some(
    ({ design }) => !bringsNone(design) && sameFilaments(filaments, design.filaments),
  );

/**
 * The next design, dressed as the pot of now; `was` is the one of the catalogue it came from,
 * `usual` the filaments of a design that brings none. `untouched` says whether the list of now is
 * still the one the page began with, and comes back for the next.
 */
export function dressed(
  now: Design,
  was: Design,
  next: Design,
  usual: readonly Filament[],
  untouched: boolean,
): { design: Design; untouched: boolean } {
  const free = untouched || brought(now.filaments);
  const theirs = bringsNone(next) ? usual : next.filaments;
  const out: Design = { ...next, ...pick(now, KEPT) };
  // Little feet belong to a figure and wood to a stone, and they go with it.
  const own = (d: Design) => d.legs === "feet" || d.legs === "stump";
  if (own(next)) Object.assign(out, pick(next, ["legs", "legCount", "legHeight"]));
  else if (own(was) && now.legs === was.legs) out.legs = "none";
  // So does a thicker wall, which openings need to be deep.
  if (now.wall === DEFAULTS.wall || now.wall === was.wall) out.wall = next.wall;
  // A design says how wide a light fits into it. Once that was changed it is the user's own light.
  for (const key of ["lightWide", "lightWall"] as const)
    if (now[key] !== was[key]) out[key] = now[key];
  const watered = pick(now, WATERING);
  const asWas = same(watered, pick(was, WATERING));
  if (!brings(next) || !(asWas || same(watered, USUAL)))
    // What a design brought goes with it, and leaves the usual.
    Object.assign(out, brings(was) && asWas ? USUAL : watered);
  const wrapped = pick(now, WRAP);
  if (!same(wrapped, pick(was, WRAP)) && !same(wrapped, pick(DEFAULTS, WRAP)))
    Object.assign(out, wrapped, { cover: now.cover || next.cover });
  // A drawing is work: another design does not take it away.
  if (next.drawing.length === 0) out.drawing = now.drawing;
  if (free) out.filaments = theirs;
  else out.filaments = [...now.filaments, ...theirs.slice(now.filaments.length)];
  const mine = !coloured(next) && !asIn(now, was);
  if (mine) Object.assign(out, pick(now, PLACES), { filaments: now.filaments });
  const zones = mine ? now.wears : next.wears;
  const wears: Wears = { ...now.wears, pot: zones.pot };
  for (const zone of ZONES) wears[zone] = zones[zone];
  // What is printed beside the pot has the pot's filament or what the design says, unless it was
  // given another.
  for (const part of Object.keys(wears) as (keyof Wears)[]) {
    if (part === "pot" || ZONES.some((zone) => zone === part)) continue;
    if (now.wears[part] === now.wears.pot || now.wears[part] === was.wears[part])
      wears[part] = mine ? zones.pot : zones[part];
  }
  for (const part of Object.keys(wears) as (keyof Wears)[])
    wears[part] = Math.min(wears[part], out.filaments.length - 1);
  out.wears = wears;
  return { design: out, untouched: free && sameFilaments(out.filaments, usual) };
}
