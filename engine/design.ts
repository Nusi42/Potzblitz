// What is designed. The engine knows nothing of the page.

import { FILAMENTS, toFilaments, toWears, WEARS, type Filament, type Wears } from "./filaments.ts";
import { REPEATS, toDrawing, type Stroke } from "./drawing.ts";
import { MATERIALS, type Material } from "./strength.ts";
import { EDGES, STRIPES } from "./zones.ts";
import { NO_PICTURE, NO_TEXT, toMark, type Mark } from "./marks.ts";

/** Where it is open: at the top, in its wall below a closed roof, or at the ends of its arms. */
export const FORMS = ["top", "side", "arms"] as const;
/** What is seen from above. */
export const SECTIONS = [
  "round",
  "polygon",
  "star",
  "flower",
  "shell",
  "wavy",
  "gear",
  "oval",
  "heart",
  "drop",
  "lens",
  "pebble",
  "box",
] as const;
/** How the middle of the pot moves aside going up. */
export const LEANINGS = ["none", "lean", "bow", "sway"] as const;
/** Where along the height that shape is; elsewhere the pot is round. */
export const MORPHS = ["all", "top", "bottom", "middle"] as const;
export const RIMS = ["flat", "waves", "petals", "zigzag", "battlement", "slant", "ears"] as const;
export const TEXTURES = [
  "none",
  "ribs",
  "flutes",
  "pleats",
  "sway",
  "chevrons",
  "rings",
  "terraces",
  "ripples",
  "diamonds",
  "lattice",
  "quilt",
  "scales",
  "bubbles",
  "dimples",
  "studs",
  "bricks",
  "weave",
  "knit",
  "honeycomb",
  "cracks",
  "pebbles",
  "facets",
  "gem",
  "bark",
  "hammered",
  "drape",
  "leaves",
  "cactus",
  "bamboo",
  "seigaiha",
  "maze",
  "stars",
  "happy",
  "sleepy",
  "grumpy",
  "cat",
  "kumiko",
  "spots",
  "terrazzo",
  "veins",
  "contours",
  "vine",
  "lenses",
  "rope",
  "craters",
  "thorns",
  "stepped",
  "meander",
  "calm",
  "unseen",
  "unheard",
  "unsaid",
  "drawn",
  "hug",
  "cheer",
  "hearts",
  "paws",
  "mushrooms",
  "moons",
  "twigs",
  "grain",
  "hollows",
  "herringbone",
] as const;
/** The patterns that are a face, which there is once, in front. */
export const FACES: readonly Design["texture"][] = [
  ...(["happy", "sleepy", "grumpy", "cat"] as const),
  ...(["calm", "unseen", "unheard", "unsaid", "hug", "cheer"] as const),
];
const SINGLE = ["facets", "gem", "drawn", ...FACES];
/** What can be where the pattern is not. */
export const RESTS = TEXTURES.filter((t) => !SINGLE.includes(t));
export const WATERS = ["none", "saucer", "wrap", "tray", "cup", "cord", "tubes", "moat"] as const;
export const FLOATS = ["air", "box"] as const;
export const OPENS = [
  "none",
  "diamonds",
  "honeycomb",
  "slots",
  "rounds",
  "leaves",
  "cells",
  "arches",
] as const;
export const LEGS = ["none", "straight", "splayed", "feet", "stump"] as const;
/** Whether it stands on legs of its own to put in; little feet are a part of it. */
export const onLegs = (d: Pick<Design, "legs" | "use">): boolean =>
  (d.legs === "straight" || d.legs === "splayed") && d.use === "stand";
/** Whether it stands in a piece of wood that is open at the top. */
export const onStump = (d: Pick<Design, "legs" | "use">): boolean =>
  d.legs === "stump" && d.use === "stand";
export const onFeet = (d: Pick<Design, "legs" | "use">): boolean =>
  d.legs === "feet" && d.use === "stand";
/** What is really there: some choices rule out others, which are kept for when they are not. */
type Of<K extends keyof Design> = Pick<Design, K>;
export const hasReservoir = (d: Of<"water" | "solid">): boolean =>
  (d.water === "cup" || d.water === "cord") && !d.solid;
export const hiddenTray = (d: Of<"water" | "solid">): boolean => d.water === "tray" && !d.solid;
export const wrapTray = (d: Of<"water" | "solid">): boolean => d.water === "wrap" && !d.solid;
/** How a tray that wraps around a pot ends above. */
export const WRAP_EDGES = ["slant", "straight", "waves", "zigzag"] as const;
/** What needs no tray, so that one can wrap around it for its looks and for what is spilt. */
const ALONE: readonly string[] = ["none", "cup", "cord", "tubes"];
export const coverable = (d: Of<"water" | "solid" | "form">): boolean =>
  ALONE.includes(d.water) && !d.solid && d.form !== "arms";
/** Whether a tray wraps around the pot, for water or not. Between joined pots there is no room. */
export const covered = (d: Of<"water" | "solid" | "form" | "cover">): boolean =>
  d.cover && coverable(d);
export const wraps = (d: Of<"water" | "solid" | "form" | "cover">): boolean =>
  wrapTray(d) || covered(d);
/** A cup around the foot that is one piece with the pot. */
export const moated = (d: Of<"water" | "solid">): boolean => d.water === "moat" && !d.solid;
export const onTubes = (d: Of<"water" | "solid">): boolean => d.water === "tubes" && !d.solid;
export const opened = (d: Of<"open" | "water" | "solid">): boolean =>
  d.open !== "none" && !d.solid && !onTubes(d);
/** Cut from the rim down, so that what stands in the pot is seen. */
export const arched = (d: Of<"open" | "water" | "solid" | "use">): boolean =>
  opened(d) && d.open === "arches" && d.use === "stand";
/** Whether a pot or an insert stands in this one and can rise above its rim. */
export const lined = (d: Of<"open" | "water" | "solid" | "use" | "light">): boolean =>
  !d.light &&
  (arched(d) || (opened(d) && d.open !== "arches" && d.use !== "wall")) &&
  (arched(d) || d.water === "none" || hiddenTray(d) || hasReservoir(d));
/** The section of what stands around a pot and is not twisted, so a twisted one has room in it. */
export const sectionAround = (d: Of<"twist" | "section">): Design["section"] =>
  d.twist === 0 && ["polygon", "oval", "box"].includes(d.section) ? d.section : "round";
export const patterned = (d: Of<"texture">): boolean => d.texture !== "none";
/** Whether there are places without the pattern. */
export const bordered = (d: Of<"texture" | "plain" | "plainTilt" | "patternWide">): boolean =>
  patterned(d) && (d.plain > 0 || d.plainTilt > 0 || d.patternWide < 1);
/** How the pots around another are watered. */
export const AROUND_WATERS = ["same", "none", "saucer", "cord"] as const;
export const USES = ["stand", "hang", "wall"] as const;

/** Whether the inside of a lamp follows the pattern, so that its wall is equally thick everywhere. */
export const evenly = (d: Of<"light" | "lightEven">): boolean => d.light && d.lightEven;
/** Whether a lamp has an opening at its foot for a cable. */
export const notched = (d: Of<"light" | "notch" | "solid">): boolean =>
  d.light && d.notch && !d.solid;

/** How many heights the outline is given at, evenly spaced from the foot to the rim. */
export const KNOTS = 9;

export interface Design {
  /** The one of the catalogue it began as. */
  style: string;
  /** What the user calls it and its files; empty for a name by its style. */
  name: string;
  /** In mm; the diameter is that of the widest place without the pattern. */
  height: number;
  diameter: number;
  /** The radius at each height, as a part of the widest. */
  outline: number[];
  /** Whether the outline is a curve; otherwise it has edges. */
  smooth: boolean;
  form: (typeof FORMS)[number];
  /** An opening in the wall: its lower end and its height, as parts of the pot's height. */
  windowLow: number;
  windowHigh: number;
  /** How wide it is there, as a part of the pot, and where, in degrees to the right of the front. */
  windowWide: number;
  windowAround: number;
  /** Arms: how many, the room between neighbours in mm, and how high the second is and those after
   * it, as parts of the first. */
  armCount: number;
  armGap: number;
  armLow: number;
  armLow3: number;
  armLow4: number;
  armLow5: number;
  armLow6: number;
  /** One of the arms, whose foot is the middle between them. Never chosen or saved. */
  halved?: true | undefined;
  section: (typeof SECTIONS)[number];
  /** Corners, petals or teeth. */
  sides: number;
  /** How far the section is from round, 0 to 1. */
  sharp: number;
  morph: (typeof MORPHS)[number];
  /** Degrees from the foot to the rim. */
  twist: number;
  leaning: (typeof LEANINGS)[number];
  /** How far aside, as a part of the height, and to where, in degrees to the right of the front. */
  lean: number;
  leanTo: number;
  rim: (typeof RIMS)[number];
  rimCount: number;
  /** In mm. */
  rimHeight: number;
  texture: (typeof TEXTURES)[number];
  /** How often the pattern goes around, and up. */
  count: number;
  rows: number;
  /** How far it stands out, in mm. */
  depth: number;
  /** Which of the patterns that are left to chance. */
  seed: number;
  /** The part of the height that stays without the pattern, from the foot. */
  plain: number;
  /** How much of the height that border rises going half around the pot. */
  plainTilt: number;
  /** The pattern is below that border instead of above it. */
  patternBelow: boolean;
  /** How much of the way around has the pattern, and where its middle is, in degrees. */
  patternWide: number;
  patternAround: number;
  /** In a filament of its own it lies flush in the wall. */
  inlaid: boolean;
  /** Another pattern on the other side of the border, as deep as the first. */
  rest: (typeof TEXTURES)[number];
  restCount: number;
  restRows: number;
  /** What the user drew for the pattern "drawn", and how it is repeated. */
  drawing: readonly Stroke[];
  repeat: (typeof REPEATS)[number];
  /** Each row of "all" is moved on by this part of a tile. */
  shift: number;
  /** Of "diagonal": how many climb beside each other, the free rows between, and the way. */
  strands: number;
  gap: number;
  leftwards: boolean;
  /** Where a drawing is that is not repeated upwards or around. */
  drawUp: number;
  drawAround: number;
  /** Openings through the wall, how often around and up, and the bars between them in mm. */
  open: (typeof OPENS)[number];
  openCount: number;
  openRows: number;
  /** Only where the pattern is. */
  openWithin: boolean;
  bar: number;
  /** How much smaller they are on the side of the soil, as a part of their size. */
  openNarrow: number;
  /** Down to where a skin closes them behind, as a part of the height from the top. */
  openSkin: number;
  /** Cut from the rim down: how many, how wide, as a part of the way to the next, and how deep. */
  arches: number;
  archWide: number;
  archDeep: number;
  /** How far the pot that stands in this one rises above its rim, in mm. */
  innerUp: number;
  /** Grooves to press filament into, the mm between them, and where their middle is. */
  bands: number;
  bandGap: number;
  bandsUp: number;
  wall: number;
  floor: number;
  /**
   * Closed, with holes and a saucer, a tray that wraps around or one that is the pot's own
   * foot, with a reservoir and a way up for the water, filled up around glass tubes, or with
   * holes into a cup around its foot that is one piece with it.
   */
  water: (typeof WATERS)[number];
  /** The height of the water in mm. */
  reservoir: number;
  /** A hole in the wall that lets out what is too much. */
  overflow: boolean;
  /** What swims in the reservoir: a closed box of air, or one to fill with cork or foam. */
  floatOf: (typeof FLOATS)[number];
  /** How high a tray that wraps around rises, as a part of the pot, and whether it has the pattern. */
  trayHigh: number;
  /** Whether such a tray is there without the water needing it. */
  cover: boolean;
  /** How it ends above, its lowest place as a part of the pot, its waves, and turned by degrees. */
  wrapEdge: (typeof WRAP_EDGES)[number];
  wrapLow: number;
  wrapWaves: number;
  wrapTurn: number;
  /** How much further out it is at its top than at its foot, and its wall, in mm. */
  wrapFlare: number;
  wrapThick: number;
  trayPattern: boolean;
  /** How high the cup around the foot is, as a part of the pot. */
  moatHigh: number;
  tubes: number;
  /** The outside of a tube in mm. */
  tubeWidth: number;
  /** They carry the saucer, or a plate where there is none. Little feet sit in front, below a face. */
  legs: (typeof LEGS)[number];
  legCount: number;
  legHeight: number;
  /** How far up a piece of wood reaches around the pot, as a part of it, and how rough it is. */
  stumpUp: number;
  stumpRough: number;
  use: (typeof USES)[number];
  /** The holes for cords: how many, how wide, how far below the rim, and thicker around them. */
  hangCount: number;
  hangHole: number;
  hangBelow: number;
  hangStrong: boolean;
  /** What it is printed in, for how much it weighs and carries. */
  material: Material;
  /** How many pots join it, and how wide they are, as a part of its own diameter. */
  around: number;
  aroundWide: number;
  /** How far the middle of each is out of its edge, as a part of their radius. */
  aroundOut: number;
  /** Between a dovetail and its slot, on each side, in mm. */
  aroundPlay: number;
  /** How the others are watered. */
  aroundWater: (typeof AROUND_WATERS)[number];
  /** Without the hollow, for a slicer's vase mode. */
  solid: boolean;
  /** A shade to put over a light: open below, with a wall of its own, and nothing for plants. */
  light: boolean;
  lightWall: number;
  /** How wide the light is that goes inside, in mm. It changes nothing but the hints. */
  lightWide: number;
  /** The outline the other way up, for what is wide at its top. */
  lightTurned: boolean;
  /** The inside follows the pattern, which would be dark where it is deep. */
  lightEven: boolean;
  /** An opening at the foot for the cable: how wide, and where, in degrees to the right of the front. */
  notch: boolean;
  notchWide: number;
  notchAround: number;
  picture: Mark;
  text: Mark;
  /** How much of its height is the rim or the foot, where they have a filament of their own. */
  rimZone: number;
  footZone: number;
  /** The line that ends them, and how many waves, teeth or drips it has. */
  zoneEdge: (typeof EDGES)[number];
  zoneWaves: number;
  /** How much of the height a slanted one rises. */
  zoneTilt: number;
  stripes: (typeof STRIPES)[number];
  /** How many there are around and up, or how many waves each has. */
  stripeCount: number;
  stripeRows: number;
  /** How much of the wall they take. */
  stripeWide: number;
  /** How often upright ones go around, besides what the pot is twisted. */
  stripeTurns: number;
  /** Where the first upright one is, in degrees to the right of the front. */
  stripeAround: number;
  /** Each has the next filament of the list. */
  stripesInTurn: boolean;
  /** Those in the printer, and which of them each part is printed in. */
  filaments: readonly Filament[];
  wears: Readonly<Wears>;
}

export const DEFAULTS: Design = {
  style: "",
  name: "",
  height: 120,
  diameter: 120,
  outline: [0.72, 0.755, 0.79, 0.825, 0.86, 0.895, 0.93, 0.965, 1],
  smooth: true,
  form: "top",
  ...{ windowLow: 0.42, windowHigh: 0.48, windowWide: 0.65, windowAround: 0 },
  ...{ armCount: 2, armGap: 20, armLow: 0.75 },
  ...{ armLow3: 0.55, armLow4: 0.85, armLow5: 0.65, armLow6: 0.45 },
  section: "round",
  sides: 6,
  sharp: 1,
  morph: "all",
  twist: 0,
  leaning: "none",
  lean: 0.2,
  leanTo: 90,
  rim: "flat",
  rimCount: 8,
  rimHeight: 8,
  texture: "none",
  count: 24,
  rows: 8,
  depth: 3,
  seed: 1,
  plain: 0,
  plainTilt: 0,
  patternBelow: false,
  patternWide: 1,
  patternAround: 0,
  inlaid: false,
  rest: "none",
  restCount: 24,
  restRows: 8,
  drawing: [],
  repeat: "all",
  shift: 0,
  strands: 2,
  gap: 1,
  leftwards: false,
  drawUp: 0.5,
  drawAround: 0,
  open: "none",
  openCount: 16,
  openRows: 5,
  openWithin: false,
  bar: 3,
  openNarrow: 0,
  openSkin: 0,
  ...{ arches: 2, archWide: 0.5, archDeep: 0.7 },
  // Before there was a choice it ended below the rim.
  innerUp: -3,
  bands: 0,
  bandGap: 5,
  bandsUp: 0.8,
  wall: 2,
  floor: 2.4,
  water: "none",
  reservoir: 30,
  overflow: false,
  floatOf: "air",
  trayHigh: 0.4,
  ...{ cover: false, wrapEdge: "slant", wrapLow: 0.12, wrapWaves: 5, wrapTurn: 0 },
  ...{ wrapFlare: 0, wrapThick: 2 },
  trayPattern: false,
  moatHigh: 0.2,
  tubes: 3,
  tubeWidth: 20,
  legs: "none",
  legCount: 4,
  legHeight: 60,
  ...{ stumpUp: 0.55, stumpRough: 0.6 },
  use: "stand",
  ...{ hangCount: 3, hangHole: 5, hangBelow: 9 },
  // As it was before one could choose; the designs of the catalogue have it.
  hangStrong: false,
  material: "petg",
  around: 0,
  aroundWide: 0.8,
  aroundOut: 0.2,
  aroundPlay: 0.1,
  // Before there was a choice they were closed.
  aroundWater: "none",
  solid: false,
  ...{ light: false, lightWall: 1.2, lightWide: 70, lightTurned: false, lightEven: false },
  ...{ notch: true, notchWide: 6, notchAround: 180 },
  picture: NO_PICTURE,
  text: NO_TEXT,
  rimZone: 0.15,
  footZone: 0.2,
  zoneEdge: "straight",
  zoneWaves: 14,
  zoneTilt: 0.35,
  stripes: "none",
  stripeCount: 8,
  stripeRows: 6,
  stripeWide: 0.5,
  stripeTurns: 0,
  stripeAround: 0,
  stripesInTurn: false,
  filaments: FILAMENTS,
  wears: WEARS,
};

export const LIMITS = {
  height: [30, 500],
  diameter: [30, 500],
  sides: [2, 24],
  sharp: [0, 1],
  twist: [-720, 720],
  lean: [0, 0.5],
  leanTo: [-180, 180],
  rimCount: [1, 40],
  rimHeight: [0, 60],
  count: [1, 120],
  rows: [1, 80],
  depth: [0, 15],
  seed: [1, 999],
  plain: [0, 0.8],
  plainTilt: [0, 1],
  patternWide: [0.1, 1],
  patternAround: [-180, 180],
  shift: [0, 1],
  strands: [1, 12],
  gap: [0, 6],
  drawUp: [0, 1],
  drawAround: [-180, 180],
  openCount: [3, 60],
  openRows: [1, 30],
  restCount: [1, 120],
  restRows: [1, 80],
  trayHigh: [0.05, 0.8],
  wrapLow: [0.05, 0.8],
  wrapWaves: [2, 40],
  wrapTurn: [-180, 180],
  wrapFlare: [0, 40],
  wrapThick: [1.2, 8],
  moatHigh: [0.08, 0.5],
  openNarrow: [0, 0.9],
  openSkin: [0, 1],
  bar: [1.2, 15],
  windowLow: [0.15, 0.75],
  windowHigh: [0.15, 0.75],
  windowWide: [0.3, 0.95],
  windowAround: [-180, 180],
  armCount: [2, 6],
  armGap: [4, 200],
  armLow: [0.3, 1],
  armLow3: [0.3, 1],
  armLow4: [0.3, 1],
  armLow5: [0.3, 1],
  armLow6: [0.3, 1],
  arches: [1, 8],
  archWide: [0.2, 0.9],
  archDeep: [0.1, 0.9],
  innerUp: [-10, 200],
  stumpUp: [0.1, 0.8],
  stumpRough: [0, 1],
  bands: [0, 30],
  bandGap: [3, 50],
  bandsUp: [0, 1],
  tubes: [1, 12],
  tubeWidth: [8, 60],
  legCount: [3, 6],
  around: [0, 8],
  aroundWide: [0.3, 1.5],
  aroundOut: [0, 0.7],
  aroundPlay: [0, 0.5],
  hangCount: [3, 5],
  hangHole: [3, 12],
  hangBelow: [6, 60],
  legHeight: [15, 200],
  wall: [0.8, 8],
  floor: [0.8, 10],
  reservoir: [10, 120],
  rimZone: [0.02, 0.9],
  footZone: [0.02, 0.9],
  zoneWaves: [2, 60],
  zoneTilt: [0, 0.9],
  stripeCount: [1, 40],
  stripeRows: [1, 40],
  stripeWide: [0.05, 1],
  stripeTurns: [-3, 3],
  stripeAround: [-180, 180],
  lightWall: [0.6, 4],
  lightWide: [10, 200],
  notchWide: [3, 30],
  notchAround: [-180, 180],
} as const satisfies Partial<Record<keyof Design, readonly [min: number, max: number]>>;
export type NumberKey = keyof typeof LIMITS;
const WHOLE: readonly NumberKey[] = [
  ...["sides", "rimCount", "count", "rows", "seed", "strands", "gap"],
  ...["zoneWaves", "wrapWaves", "armCount", "stripeCount", "stripeRows"],
  ...[
    "restCount",
    "restRows",
    "openCount",
    "openRows",
    "arches",
    "bands",
    "tubes",
    "legCount",
    "around",
    "hangCount",
  ],
] as NumberKey[];
/** Of the widest radius: less leaves no room for a hollow. */
export const NARROWEST = 0.12;

/** A design from anywhere, such as a file: what is missing or cannot be is as usual. */
export function toDesign(from: unknown): Design {
  const raw = (typeof from === "object" && from !== null ? from : {}) as Record<string, unknown>;
  const out: Design = { ...DEFAULTS };
  for (const [name, [min, max]] of Object.entries(LIMITS)) {
    const key = name as NumberKey;
    const v = raw[key];
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const inside = Math.min(max, Math.max(min, v));
    out[key] = WHOLE.includes(key) ? Math.round(inside) : inside;
  }
  const one = <T extends string>(all: readonly T[], v: unknown, usual: T): T =>
    all.find((a) => a === v) ?? usual;
  const yes = (v: unknown, usual: boolean) => (typeof v === "boolean" ? v : usual);
  out.style = typeof raw.style === "string" ? raw.style.slice(0, 60) : "";
  out.name = typeof raw.name === "string" ? raw.name.slice(0, 60) : "";
  out.form = one(FORMS, raw.form, DEFAULTS.form);
  out.section = one(SECTIONS, raw.section, DEFAULTS.section);
  out.morph = one(MORPHS, raw.morph, DEFAULTS.morph);
  out.leaning = one(LEANINGS, raw.leaning, DEFAULTS.leaning);
  out.repeat = one(REPEATS, raw.repeat, DEFAULTS.repeat);
  out.drawing = toDrawing(raw.drawing);
  out.rim = one(RIMS, raw.rim, DEFAULTS.rim);
  out.texture = one(TEXTURES, raw.texture, DEFAULTS.texture);
  out.water = one(WATERS, raw.water, DEFAULTS.water);
  out.open = one(OPENS, raw.open, DEFAULTS.open);
  out.legs = one(LEGS, raw.legs, DEFAULTS.legs);
  out.aroundWater = one(AROUND_WATERS, raw.aroundWater, DEFAULTS.aroundWater);
  out.material = one(MATERIALS, raw.material, DEFAULTS.material);
  out.use = one(USES, raw.use, DEFAULTS.use);
  out.zoneEdge = one(EDGES, raw.zoneEdge, DEFAULTS.zoneEdge);
  out.stripes = one(STRIPES, raw.stripes, DEFAULTS.stripes);
  out.stripesInTurn = yes(raw.stripesInTurn, DEFAULTS.stripesInTurn);
  out.patternBelow = yes(raw.patternBelow, DEFAULTS.patternBelow);
  out.openWithin = yes(raw.openWithin, DEFAULTS.openWithin);
  out.cover = yes(raw.cover, DEFAULTS.cover);
  out.wrapEdge = one(WRAP_EDGES, raw.wrapEdge, DEFAULTS.wrapEdge);
  out.trayPattern = yes(raw.trayPattern, DEFAULTS.trayPattern);
  out.rest = one(RESTS, raw.rest, DEFAULTS.rest);
  out.inlaid = yes(raw.inlaid, DEFAULTS.inlaid);
  out.leftwards = yes(raw.leftwards, DEFAULTS.leftwards);
  out.smooth = yes(raw.smooth, DEFAULTS.smooth);
  out.floatOf = one(FLOATS, raw.floatOf, DEFAULTS.floatOf);
  out.overflow = yes(raw.overflow, DEFAULTS.overflow);
  out.hangStrong = yes(raw.hangStrong, DEFAULTS.hangStrong);
  out.solid = yes(raw.solid, DEFAULTS.solid);
  out.light = yes(raw.light, DEFAULTS.light);
  out.lightTurned = yes(raw.lightTurned, DEFAULTS.lightTurned);
  out.lightEven = yes(raw.lightEven, DEFAULTS.lightEven);
  out.notch = yes(raw.notch, DEFAULTS.notch);
  out.picture = toMark(raw.picture, NO_PICTURE, true);
  out.text = toMark(raw.text, NO_TEXT, false);
  out.filaments = toFilaments(raw.filaments);
  out.wears = toWears(raw.wears, out.filaments.length);
  const { outline } = raw;
  const fits = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  out.outline =
    Array.isArray(outline) && outline.length === KNOTS && outline.every(fits)
      ? outline.map((v) => Math.min(1, Math.max(NARROWEST, v)))
      : [...DEFAULTS.outline];
  return out;
}

/** What a closed roof leaves to choose: nothing goes in from above, and nothing holds it up there. */
const ROOFED: readonly Design["water"][] = ["none", "saucer", "wrap", "tray", "moat"];
/** What of the height has the shape, once it is the other way up. */
export const TURNED = { all: "all", top: "bottom", bottom: "top", middle: "middle" } as const;
/** A lamp as it is built. Settled once more it stays the same. */
function lamp(d: Design): Design {
  const turned = d.lightTurned && {
    ...{ outline: d.outline.toReversed(), morph: TURNED[d.morph] },
    lightTurned: false,
  };
  return {
    ...{ ...d, form: "top", use: "stand", legs: "none", water: "none", cover: false, around: 0 },
    ...{ wall: d.lightWall, floor: 0 },
    ...turned,
  };
}
/**
 * Without what its form or a light inside rules out; that is kept in the design for when it is
 * open at the top again, or a pot.
 */
export function settled(d: Design): Design {
  if (d.light) return lamp(d);
  if (d.solid) return d.form === "top" ? d : { ...d, form: "top" };
  const alone = { use: "stand", open: "none", around: 0 } as const;
  switch (d.form) {
    case "top":
      return d;
    case "side":
      return {
        // One that leans would have a ceiling that leans, too, and need supports.
        ...{ ...d, ...alone, rim: "flat", leaning: "none" },
        water: ROOFED.includes(d.water) ? d.water : "none",
      };
    case "arms":
      return { ...d, ...alone, water: "none", legs: "none", leaning: "none" };
  }
}
