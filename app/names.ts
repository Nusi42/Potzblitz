// What the choices of a design are called on the page.
import type { PartName } from "../engine/build.ts";
import type { Kind } from "../engine/catalogue.ts";
import type { Design } from "../engine/design.ts";
import type { Stroke } from "../engine/drawing.ts";
import { MATERIAL } from "../engine/strength.ts";
import type { Mix } from "../engine/zones.ts";
import type { View } from "./arranged.ts";
import { t } from "./lang.ts";

export type Names<K extends string> = Record<K, string>;

export const KIND: Names<Kind> = {
  classic: t("Classic"),
  grooves: t("Grooves"),
  geometric: t("Geometric"),
  woven: t("Woven"),
  openwork: t("Openwork"),
  nature: t("Nature"),
  wild: t("Wild"),
  faces: t("Faces"),
  colourful: t("Several colours"),
  lopsided: t("Asymmetric"),
  drawn: t("Drawn by hand"),
  joined: t("Pots that join"),
};
export const FORM: Names<Design["form"]> = {
  top: t("At the top"),
  side: t("In the wall, under a roof"),
  arms: t("At the ends of arms"),
};
export const SECTION: Names<Design["section"]> = {
  round: t("Round"),
  polygon: t("Polygon"),
  star: t("Star"),
  flower: t("Flower"),
  shell: t("Shell"),
  wavy: t("Wavy"),
  gear: t("Gear"),
  oval: t("Oval"),
  heart: t("Heart"),
  drop: t("Drop"),
  lens: t("Lens"),
  pebble: t("Pebble"),
  box: t("Box"),
};
export const MORPH: Names<Design["morph"]> = {
  all: t("Everywhere"),
  top: t("At the rim"),
  bottom: t("At the foot"),
  middle: t("In the middle"),
};
export const RIM: Names<Design["rim"]> = {
  flat: t("Flat"),
  waves: t("Waves"),
  petals: t("Petals"),
  zigzag: t("Zigzag"),
  battlement: t("Battlements"),
  slant: t("Slanted"),
  ears: t("Ears"),
};
export const TEXTURE: Names<Design["texture"]> = {
  none: t("None"),
  ribs: t("Ribs"),
  flutes: t("Flutes"),
  pleats: t("Pleats"),
  sway: t("Swaying ribs"),
  chevrons: t("Chevrons"),
  rings: t("Rings"),
  terraces: t("Terraces"),
  ripples: t("Ripples"),
  diamonds: t("Diamonds"),
  lattice: t("Lattice"),
  quilt: t("Quilt"),
  scales: t("Scales"),
  bubbles: t("Bubbles"),
  dimples: t("Dimples"),
  studs: t("Studs"),
  bricks: t("Bricks"),
  weave: t("Weave"),
  knit: t("Knit"),
  honeycomb: t("Honeycomb"),
  cracks: t("Cracks"),
  pebbles: t("Pebbles"),
  facets: t("Rough facets"),
  gem: t("Even facets"),
  bark: t("Bark"),
  hammered: t("Hammered"),
  drape: t("Drapes"),
  leaves: t("Leaves"),
  cactus: t("Cactus"),
  bamboo: t("Bamboo"),
  seigaiha: t("Sea waves"),
  maze: t("Maze"),
  stars: t("Stars"),
  happy: t("Happy face"),
  sleepy: t("Sleepy face"),
  grumpy: t("Grumpy face"),
  cat: t("Cat's face"),
  kumiko: t("Kumiko"),
  spots: t("Spots"),
  terrazzo: t("Terrazzo"),
  veins: t("Veins"),
  contours: t("Contour lines"),
  vine: t("Climbing plant"),
  lenses: t("Lenses"),
  hollows: t("Hollows"),
  herringbone: t("Steep zigzag"),
  rope: t("Rope"),
  craters: t("Craters"),
  thorns: t("Thorns"),
  stepped: t("Stepped diamonds"),
  meander: t("Meander"),
  calm: t("Calm face"),
  unseen: t("Sees nothing"),
  unheard: t("Hears nothing"),
  unsaid: t("Says nothing"),
  drawn: t("My own"),
  hug: t("Holds a heart"),
  cheer: t("Cheers"),
  hearts: t("Hearts"),
  paws: t("Paws"),
  mushrooms: t("Mushrooms"),
  moons: t("Moon and stars"),
  twigs: t("Twigs"),
  grain: t("Wood grain"),
};
export const LEANING: Names<Design["leaning"]> = {
  none: t("Upright"),
  lean: t("Leaning"),
  bow: t("Bowed"),
  sway: t("Swaying"),
};
export const TOOL: Names<Stroke["tool"]> = {
  brush: t("Brush"),
  spray: t("Spray"),
  eraser: t("Eraser"),
};
export const REPEAT: Names<Design["repeat"]> = {
  all: t("Everywhere"),
  diagonal: t("Diagonally around the pot"),
  around: t("In one row around"),
  up: t("In one column upwards"),
  once: t("Only once"),
};
export const WATER: Names<Design["water"]> = {
  none: t("Closed"),
  saucer: t("Holes and saucer"),
  wrap: t("Holes and wrap-around tray"),
  tray: t("Hidden tray, turned shut"),
  cup: t("Reservoir, soil as a wick"),
  cord: t("Reservoir, cords as wicks"),
  tubes: t("Glass tubes in a full pot"),
  moat: t("Cup at the foot, in one piece"),
};
export const AROUND_WATER: Names<Design["aroundWater"]> = {
  same: t("Like the one in the middle"),
  none: WATER.none,
  saucer: WATER.saucer,
  cord: WATER.cord,
};
export const OPEN: Names<Design["open"]> = {
  none: t("None"),
  diamonds: t("Diamonds"),
  honeycomb: t("Honeycomb"),
  slots: t("Slots"),
  rounds: t("Circles"),
  leaves: t("Leaves"),
  cells: t("Cells"),
  arches: t("Arches from the rim"),
};
export const LEGS: Names<Design["legs"]> = {
  none: t("None"),
  straight: t("Straight"),
  splayed: t("Splayed"),
  feet: t("Little feet"),
  stump: t("Piece of wood"),
};
export const USE: Names<Design["use"]> = {
  stand: t("Standing"),
  hang: t("Hanging"),
  wall: t("On the wall"),
};
const softens = ({ name, soft }: (typeof MATERIAL)["pla"]) =>
  t("{0}, soft from about {1} °C", name, soft);
export const MATERIALS: Names<Design["material"]> = {
  pla: softens(MATERIAL.pla),
  petg: softens(MATERIAL.petg),
  asa: softens(MATERIAL.asa),
};
export const VIEW: Names<View> = {
  together: t("Assembled"),
  pot: t("Pot alone"),
  parts: t("Print bed"),
};
export const STRIPES: Names<Design["stripes"]> = {
  none: t("None"),
  rings: t("Rings"),
  waves: t("Waves"),
  upright: t("Upright"),
  checks: t("Checks"),
};
export const EDGE: Names<Design["zoneEdge"]> = {
  straight: t("Straight"),
  waves: t("Waves"),
  zigzag: t("Zigzag"),
  drips: t("Drips"),
  slant: t("Slanted"),
};
export const WRAP_EDGE: Names<Design["wrapEdge"]> = {
  slant: EDGE.slant,
  straight: EDGE.straight,
  waves: EDGE.waves,
  zigzag: EDGE.zigzag,
};
export const FLOAT: Names<Design["floatOf"]> = {
  air: t("Closed, full of air"),
  box: t("To fill with cork or foam"),
};
export const MIX: Names<Mix> = {
  pattern: t("Two-tone pattern"),
  flush: t("Flush pattern"),
  slanted: t("Dipped at an angle"),
  half: t("Half and half"),
  dipped: t("Dipped"),
  glaze: t("Running glaze"),
  inside: t("Coloured inside"),
  rings: t("Rings"),
  waves: t("Waves"),
  spiral: t("Spiral"),
  checks: t("Checks"),
  turn: t("All filaments in turn"),
};
export const PART: Names<PartName> = {
  pot: t("Pot"),
  picture: t("Picture"),
  text: t("Text"),
  tray: t("Tray"),
  side: t("Pot beside it"),
  saucer: t("Saucer"),
  legs: t("Legs"),
  inner: t("Inner pot"),
  insert: t("Insert"),
  stand: t("Stand"),
  cup: t("Wick cup"),
  float: t("Float"),
  dipstick: t("Stem of the float"),
  pattern: t("Pattern"),
  rim: t("Rim"),
  foot: t("Foot"),
  inside: t("Inside"),
  stripes: t("Stripes"),
};

export const options = <K extends string>(names: Names<K>): [K, string][] =>
  Object.entries(names) as [K, string][];

/** What is left out when something does not fit, and what helps, by the reason that the engine gives. */
const LACKS: Readonly<Record<string, readonly [what: string, helps: string]>> = {
  "The opening is too narrow for an insert.": [
    t("Reservoir"),
    t("Make the pot or its outline wider."),
  ],
  "The foot is too narrow for a reservoir.": [
    t("Reservoir"),
    t("Make the pot or its outline wider."),
  ],
  "The pot is too low for this much water.": [
    t("Reservoir"),
    t("Make the pot higher, or lower the water level."),
  ],
  "An insert does not fit in front of a flat back.": [
    t("Reservoir"),
    t("Choose another place or watering."),
  ],
  "The pots around it are too small for a reservoir.": [t("Reservoir"), t("Make the pot larger.")],
  "There is not enough water for a float.": [t("Float"), t("Raise the water level.")],
  "There is no room for a float.": [t("Float"), t("Make the pot or its outline wider.")],
  "A hidden tray does not go with a flat back.": [
    t("Tray"),
    t("Choose another place or watering."),
  ],
  "The foot is too narrow for a hidden tray.": [t("Tray"), t("Make the pot or its outline wider.")],
  "The pot is too low for a hidden tray.": [t("Tray"), t("Make the pot higher.")],
  "A pot is too small for a tray.": [t("Tray"), t("Make the pot larger.")],
  "The foot is too narrow for these legs.": [
    t("Legs"),
    t("Choose fewer of them, or make the pot wider."),
  ],
  "The tubes do not fit into this pot.": [
    t("Glass tubes in a full pot"),
    t("Choose fewer of them, or make the pot wider."),
  ],
  "An inner pot does not fit into this one.": [
    PART.inner,
    t("Choose another place, no openings, or a larger pot."),
  ],
  "There is no room for openings.": [t("Openings"), t("Make the pot larger.")],
  "Only a pot that stands can have arches.": [
    t("Openings"),
    t("Choose another place or other openings."),
  ],
  "The wall is too thin for a skin behind the openings.": [
    t("Skin behind the openings"),
    t("Make the wall thicker."),
  ],
  "The pots around it are too small to join.": [t("Pots that join"), t("Make the pot larger.")],
};
/** The reason, what is left out for it, and what helps. */
export const lacking = (problem: string): string => {
  const known = LACKS[problem];
  return known ? `${t(problem)} ${t("Left out: {0}.", known[0])} ${known[1]}` : t(problem);
};
