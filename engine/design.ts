// What is designed. The engine knows nothing of the page.

import { FILAMENTS, toFilaments, toWears, WEARS, type Filament, type Wears } from "./filaments.ts";
import { EDGES, STRIPES } from "./zones.ts";
import { NO_PICTURE, NO_TEXT, toMark, type Mark } from "./marks.ts";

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
] as const;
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
] as const;
export const WATERS = ["none", "saucer", "wrap", "tray", "cup", "cord", "tubes"] as const;
export const OPENS = ["none", "diamonds", "honeycomb", "slots", "rounds", "leaves"] as const;
export const LEGS = ["none", "straight", "splayed"] as const;
export const USES = ["stand", "hang", "wall"] as const;

/** How many heights the outline is given at, evenly spaced from the foot to the rim. */
export const KNOTS = 9;

export interface Design {
  /** The version of the file, raised when an older program could no longer read it. */
  format: 1;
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
  section: (typeof SECTIONS)[number];
  /** Corners, petals or teeth. */
  sides: number;
  /** How far the section is from round, 0 to 1. */
  sharp: number;
  morph: (typeof MORPHS)[number];
  /** Degrees from the foot to the rim. */
  twist: number;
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
  /** Openings through the wall, how often around and up, and the bars between them in mm. */
  open: (typeof OPENS)[number];
  openCount: number;
  openRows: number;
  bar: number;
  /** Grooves to press filament into, the mm between them, and where their middle is. */
  bands: number;
  bandGap: number;
  bandsUp: number;
  wall: number;
  floor: number;
  /**
   * Closed, with holes and a saucer, a tray that wraps around or one that is the pot's own
   * foot, with a reservoir and a way up for the water, or filled up around glass tubes.
   */
  water: (typeof WATERS)[number];
  /** The height of the water in mm. */
  reservoir: number;
  /** A hole in the wall that lets out what is too much. */
  overflow: boolean;
  tubes: number;
  /** The outside of a tube in mm. */
  tubeWidth: number;
  /** They carry the saucer, or a plate where there is none. */
  legs: (typeof LEGS)[number];
  legCount: number;
  legHeight: number;
  use: (typeof USES)[number];
  /** Without the hollow, for a slicer's vase mode. */
  solid: boolean;
  picture: Mark;
  text: Mark;
  /** How much of its height is the rim or the foot, where they have a filament of their own. */
  rimZone: number;
  footZone: number;
  /** The line that ends them, and how many waves, teeth or drips it has. */
  zoneEdge: (typeof EDGES)[number];
  zoneWaves: number;
  stripes: (typeof STRIPES)[number];
  /** How many there are around and up, or how many waves each has. */
  stripeCount: number;
  stripeRows: number;
  /** How much of the wall they take. */
  stripeWide: number;
  /** How often upright ones go around, besides what the pot is twisted. */
  stripeTurns: number;
  /** Each has the next filament of the list. */
  stripesInTurn: boolean;
  /** Those in the printer, and which of them each part is printed in. */
  filaments: readonly Filament[];
  wears: Readonly<Wears>;
}

export const DEFAULTS: Design = {
  format: 1,
  style: "",
  name: "",
  height: 120,
  diameter: 120,
  outline: [0.72, 0.755, 0.79, 0.825, 0.86, 0.895, 0.93, 0.965, 1],
  smooth: true,
  section: "round",
  sides: 6,
  sharp: 1,
  morph: "all",
  twist: 0,
  rim: "flat",
  rimCount: 8,
  rimHeight: 8,
  texture: "none",
  count: 24,
  rows: 8,
  depth: 3,
  seed: 1,
  plain: 0,
  open: "none",
  openCount: 16,
  openRows: 5,
  bar: 3,
  bands: 0,
  bandGap: 5,
  bandsUp: 0.8,
  wall: 2,
  floor: 2.4,
  water: "none",
  reservoir: 30,
  overflow: false,
  tubes: 3,
  tubeWidth: 20,
  legs: "none",
  legCount: 4,
  legHeight: 60,
  use: "stand",
  solid: false,
  picture: NO_PICTURE,
  text: NO_TEXT,
  rimZone: 0.15,
  footZone: 0.2,
  zoneEdge: "straight",
  zoneWaves: 14,
  stripes: "none",
  stripeCount: 8,
  stripeRows: 6,
  stripeWide: 0.5,
  stripeTurns: 0,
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
  rimCount: [1, 40],
  rimHeight: [0, 60],
  count: [3, 120],
  rows: [1, 80],
  depth: [0, 15],
  seed: [1, 999],
  plain: [0, 0.8],
  openCount: [3, 60],
  openRows: [1, 30],
  bar: [1.2, 15],
  bands: [0, 30],
  bandGap: [3, 50],
  bandsUp: [0, 1],
  tubes: [1, 12],
  tubeWidth: [8, 60],
  legCount: [3, 6],
  legHeight: [15, 200],
  wall: [0.8, 8],
  floor: [0.8, 10],
  reservoir: [10, 120],
  rimZone: [0.02, 0.9],
  footZone: [0.02, 0.9],
  zoneWaves: [2, 60],
  stripeCount: [1, 40],
  stripeRows: [1, 40],
  stripeWide: [0.05, 1],
  stripeTurns: [-3, 3],
} as const satisfies Partial<Record<keyof Design, readonly [min: number, max: number]>>;
export type NumberKey = keyof typeof LIMITS;
const WHOLE: readonly NumberKey[] = [
  ...["sides", "rimCount", "count", "rows", "seed"],
  ...["zoneWaves", "stripeCount", "stripeRows"],
  ...["openCount", "openRows", "bands", "tubes", "legCount"],
] as NumberKey[];
/** Of the widest radius: less leaves no room for a hollow. */
export const NARROWEST = 0.12;

/** What a file of a design says it is from. */
export const PROGRAM = "Potzblitz";
export const toFile = (d: Design) => ({ program: PROGRAM, ...d });
/** The design in a file; one of another program is refused. */
export function fromFile(from: unknown): Design {
  const { program, outline } = (typeof from === "object" && from !== null ? from : {}) as Record<
    string,
    unknown
  >;
  // Files did not always name their program, but always had an outline.
  const own = program === PROGRAM || (program === undefined && Array.isArray(outline));
  if (!own) throw new Error("This file holds no design of this program.");
  return toDesign(from);
}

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
  out.section = one(SECTIONS, raw.section, DEFAULTS.section);
  out.morph = one(MORPHS, raw.morph, DEFAULTS.morph);
  out.rim = one(RIMS, raw.rim, DEFAULTS.rim);
  out.texture = one(TEXTURES, raw.texture, DEFAULTS.texture);
  out.water = one(WATERS, raw.water, DEFAULTS.water);
  out.open = one(OPENS, raw.open, DEFAULTS.open);
  out.legs = one(LEGS, raw.legs, DEFAULTS.legs);
  out.use = one(USES, raw.use, DEFAULTS.use);
  out.zoneEdge = one(EDGES, raw.zoneEdge, DEFAULTS.zoneEdge);
  out.stripes = one(STRIPES, raw.stripes, DEFAULTS.stripes);
  out.stripesInTurn = yes(raw.stripesInTurn, DEFAULTS.stripesInTurn);
  out.smooth = yes(raw.smooth, DEFAULTS.smooth);
  out.overflow = yes(raw.overflow, DEFAULTS.overflow);
  out.solid = yes(raw.solid, DEFAULTS.solid);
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
