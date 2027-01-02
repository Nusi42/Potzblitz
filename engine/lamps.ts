// The designs as shades for a light: what each of the catalogue needs for it, and some that are
// made for nothing else. Each is only data, as in the catalogue.
import { CATALOGUE, CREAM, CRIMSON, designed, GOLD, NAVY, OUTLINES } from "./catalogue.ts";
import type { Kind, Own, Style } from "./catalogue.ts";
import { DEFAULTS, MEASURES, patterned, type Design, type Measures } from "./design.ts";
import { same } from "../kit/work/saved.ts";

/** What a design needs to go over a light, where it is not as usual. */
interface Needs {
  /** Only its rim is wide enough, so the outline is the other way up. */
  turned?: true;
  /** How wide the light can be, with air around it, in mm, if not 70. */
  light?: number;
  /** So many times as large, or no light would fit. */
  larger?: number;
}
/** Worked out once from how wide each is inside; a test checks that the light fits. */
const NEEDS: Readonly<Record<string, Needs>> = {
  Meiping: { light: 35, larger: 1.1 },
  "Double Gourd": { light: 45 },
  "Moon Jar": { light: 40 },
  Amphora: { turned: true, light: 35, larger: 1.2 },
  Baluster: { light: 35 },
  "Gu Beaker": { turned: true, light: 60 },
  "Pear Bottle": { light: 50 },
  "Garden Urn": { turned: true },
  Goblet: { turned: true },
  Teardrop: { light: 35 },
  "Tulip Cup": { turned: true },
  Cupcake: { turned: true },
  Tornado: { turned: true },
  "Soft Serve": { light: 35 },
  "Curtain Call": { turned: true },
  Beehive: { turned: true, light: 55 },
  Vinyl: { turned: true },
  "Rice Terrace": { turned: true },
  Accordion: { light: 65 },
  "Scallop Shell": { turned: true },
  Radiator: { light: 55 },
  Fusilli: { light: 35 },
  "Low Poly": { light: 65 },
  "Rough Diamond": { turned: true, light: 55 },
  Asteroid: { light: 55 },
  "Twisted Tower": { light: 60 },
  "Triangle Trouble": { turned: true, light: 40 },
  "Chess Tower": { light: 65 },
  Superstar: { turned: true, light: 60 },
  Starfruit: { turned: true, light: 35, larger: 1.2 },
  "Pineapple Armour": { light: 35 },
  Harlequin: { light: 65 },
  Zigzag: { light: 65 },
  "Corkscrew Hex": { turned: true },
  Obelisk: { turned: true, light: 65 },
  "Chunky Knit": { light: 55 },
  Wicker: { turned: true },
  Fishnet: { light: 55 },
  "Rope Coil": { turned: true },
  Duvet: { light: 55 },
  "Barrel Cactus": { light: 50 },
  "Pine Cone": { light: 35 },
  Artichoke: { turned: true, light: 45 },
  "Dragon Egg": { light: 35 },
  Mermaid: { turned: true, light: 35, larger: 1.15 },
  Bamboo: { light: 65 },
  Pumpkin: { turned: true, light: 50 },
  Tulip: { turned: true, light: 60 },
  Lotus: { turned: true },
  "Corn Cob": { turned: true, light: 35 },
  Blackberry: { light: 50 },
  "Golf Ball": { light: 50 },
  "Dry Lake": { turned: true },
  Giraffe: { turned: true, light: 60 },
  "Sea Urchin": { light: 55 },
  Clover: { turned: true, light: 65 },
  "Nervous System": { light: 50 },
  Kintsugi: { light: 35 },
  Meteorite: { light: 55 },
  Coppersmith: { turned: true },
  Galaxy: { turned: true },
  "Dancing Dress": { light: 50 },
  Heartthrob: { turned: true, light: 35 },
  "Drama Queen": { turned: true, light: 50 },
  Surfboard: { turned: true, light: 45 },
  Slipstream: { turned: true, light: 50 },
  "Double Vision": { light: 35, larger: 1.1 },
  DNA: { light: 35, larger: 1.3 },
  "Beehive Lounge": { light: 55 },
  Whirlwind: { light: 50 },
  "Hedge Fund": { turned: true },
  Lantern: { light: 60 },
  Trellis: { light: 60 },
  Sleepyhead: { light: 55 },
  "Gold Rush": { turned: true, light: 50 },
  Tuxedo: { light: 35, larger: 1.1 },
  "Night Terrazzo": { turned: true },
  "Mountain Map": { light: 55 },
  "Sunset Facets": { light: 60 },
  "Candy Cane": { light: 55 },
  "Desert Strata": { light: 55 },
  "Honey Drip": { light: 55 },
  "Strawberry Milk": { turned: true },
  "Secret Garden": { turned: true },
  Porcelain: { light: 40 },
  Tipsy: { light: 65 },
  "Slow Dance": { light: 35 },
  Banana: { light: 55 },
  Windswept: { turned: true },
  "Pebble Beach": { turned: true, light: 35 },
  Driftstone: { turned: true, light: 35, larger: 1.15 },
  "Eye Catcher": { light: 50 },
  Propeller: { light: 40 },
  Sash: { light: 35, larger: 1.05 },
  "Two-Faced": { turned: true, light: 55 },
  "Bald Spot": { light: 50 },
  "Lone Vine": { light: 60 },
  Armchair: { light: 60 },
  "Cherry Branch": { light: 35 },
  "Falling Leaves": { light: 55 },
  Upstream: { turned: true },
  "One Stroke": { light: 35 },
  Skyline: { light: 60 },
  Zipper: { light: 55 },
  Moonshot: { turned: true },
  "Do Not Hug": { light: 55 },
  "Rock Bottom": { turned: true, light: 50 },
  "Half Open": { light: 55 },
  Sidecar: { light: 50 },
  "Moat Point": { light: 65 },
  "Coral Reef": { light: 50 },
  "Seed Pod": { turned: true, light: 55 },
  "Plus One": { light: 65 },
  Stumped: { light: 50 },
  Hooray: { light: 50 },
  "Couch Potato": { light: 50 },
  "Window Box": { light: 55 },
  Loaf: { light: 55 },
  "Herb Garden": { light: 55 },
  "Empty Nest": { turned: true },
  "Night Shift": { light: 55 },
};

/** So high they become at most when they are made larger, in mm: most printers can do that. */
const HIGHEST = 250;
/** What is a picture on the wall, and so is seen best as a shadow: its depth is enough for that. */
const SHADOWS: readonly Design["texture"][] = [
  ...(["stars", "moons", "hearts", "paws", "mushrooms", "spots", "terrazzo", "drawn"] as const),
  ...(["kumiko", "maze", "meander", "honeycomb", "bricks", "seigaiha", "lattice"] as const),
  ...(["cracks", "veins", "vine", "contours", "happy", "sleepy", "grumpy", "cat"] as const),
];
const SHADOW = 2;
/** Behind openings that a skin closes the wall has to be this thick, in mm. */
const SKINNED = 1.6;

/** Arms and a roof keep the light out, and of pots that join there is the one in the middle. */
export const canLight = ({ kind, design }: Pick<Style, "design"> & { kind: string }): boolean =>
  design.form === "top" && kind !== "joined";

/** A design of the catalogue as a lamp; as a pot it is what it was, but for its size and depth. */
export function lampOf({ name, design: d }: Pick<Style, "name" | "design">): Design {
  const { turned = false, light = 70, larger = 1 } = NEEDS[name] ?? {};
  const shadows = patterned(d) && SHADOWS.includes(d.texture);
  const depth = shadows ? Math.min(SHADOW, d.depth) : d.depth;
  return {
    ...d,
    diameter: Math.round(d.diameter * larger),
    height: Math.max(d.height, Math.min(HIGHEST, Math.round(d.height * larger))),
    depth,
    light: true,
    lightWide: light,
    lightTurned: turned,
    lightWall: d.openSkin > 0 && d.open !== "none" ? SKINNED : DEFAULTS.lightWall,
  };
}

/** Wide at the foot, where the light goes in. */
const SHADES = {
  dome: [1, 0.99, 0.97, 0.94, 0.89, 0.82, 0.72, 0.58, 0.4],
  orb: [0.8, 0.93, 0.99, 1, 0.98, 0.92, 0.82, 0.66, 0.46],
  cone: [1, 0.91, 0.82, 0.74, 0.66, 0.58, 0.5, 0.43, 0.37],
  tall: [1, 0.97, 0.93, 0.89, 0.85, 0.81, 0.77, 0.74, 0.72],
  segments: [1, 0.88, 0.97, 0.82, 0.9, 0.74, 0.8, 0.6, 0.56],
} satisfies Record<string, number[]>;

const lamp = (
  name: string,
  outline: readonly number[],
  diameter: number,
  height: number,
  own: Own,
): { name: string; design: Design } => ({
  name,
  design: designed(name, outline, diameter, height, { light: true, ...own }),
});

/** The size is the widest diameter by the height, in mm. */
export const LAMPS: readonly { name: string; design: Design }[] = [
  lamp("Paper Moon", SHADES.orb, 150, 140, { texture: "craters", count: 6, rows: 3, depth: 2 }),
  lamp("Jellyfish", SHADES.dome, 160, 125, {
    ...{ texture: "drape", count: 14, depth: 6, section: "flower" },
    ...{ sides: 7, sharp: 0.3 },
  }),
  lamp("Glowworm", SHADES.segments, 130, 190, { texture: "rings", rows: 32, depth: 1.2 }),
  lamp("Northern Lights", SHADES.tall, 120, 220, {
    ...{ texture: "sway", count: 22, rows: 2, depth: 2.4, twist: 40 },
  }),
  lamp("Lighthouse", SHADES.cone, 140, 230, {
    ...{ stripes: "rings", stripeRows: 4, stripeWide: 0.5, colours: [CREAM, CRIMSON] },
  }),
  lamp("Night Owl", SHADES.orb, 150, 140, {
    ...{ texture: "sleepy", depth: 2, rim: "ears", rimHeight: 26 },
  }),
  lamp("Ohm Sweet Ohm", SHADES.dome, 150, 140, { texture: "knit", count: 24, rows: 13, depth: 2 }),
  lamp("Watt a Twist", SHADES.tall, 135, 200, { section: "polygon", sides: 6, twist: 90 }),
  lamp("Firefly Jar", OUTLINES.canister, 120, 150, {
    ...{ open: "rounds", openCount: 12, openRows: 7, bar: 14 },
  }),
  lamp("Bedtime Story", OUTLINES.tub, 140, 150, {
    ...{ texture: "moons", count: 9, rows: 6, depth: 1.6 },
    ...{ colours: [CREAM, NAVY, GOLD], wears: { pattern: 1 } },
  }),
];

/** Something to choose: `lamp` is the kind of those that are nothing else. */
export interface Choosable {
  name: string;
  kind: Kind | "lamp";
  design: Design;
}
/** Every lamp there is: first those that are nothing else. */
export const lamps = (): Choosable[] => [
  ...LAMPS.map((s) => ({ ...s, kind: "lamp" as const })),
  ...CATALOGUE.filter(canLight).map((s) => ({ ...s, design: lampOf(s) })),
];

/** What a design says for when a light goes inside. As long as none does it changes nothing. */
export const lightNeeds = ({ lightWide, lightTurned, lightWall }: Design) => ({
  ...{ lightWide, lightTurned, lightWall },
});
/** A pot of the catalogue that knows what it needs to be a lamp. */
const readyToLight = (s: Style): Design => ({ ...s.design, ...lightNeeds(lampOf(s)) });
/** Every pot there is, each ready to become a lamp. */
export const pots = (): Choosable[] => CATALOGUE.map((s) => ({ ...s, design: readyToLight(s) }));

/** The design of that name as a lamp or as a pot; one that is only a lamp is a pot of its shape. */
export function named(name: string, light: boolean): Design | undefined {
  const own = LAMPS.find((s) => s.name === name);
  if (own) return { ...own.design, light };
  const pot = CATALOGUE.find((s) => s.name === name);
  if (!pot) return undefined;
  return light ? { ...lampOf(pot), light } : readyToLight(pot);
}

const measures = ({ diameter, height, depth }: Measures): Measures => ({ diameter, height, depth });
/**
 * A design with a light inside, or without. What it has from the catalogue becomes what the same
 * design has there with or without one; what the user has set stays. Where that would not lead
 * back, what it was is kept in the design.
 */
export function withLight(d: Design, light: boolean): Design {
  if (d.light === light) return d;
  const here = named(d.style, d.light) ?? d;
  const there = named(d.style, light) ?? d;
  /** What these become by the catalogue. */
  const by = (from: Measures, to: Measures, its: Measures) =>
    Object.fromEntries(
      MEASURES.map((key) => [key, its[key] === from[key] ? to[key] : its[key]]),
    ) as unknown as Measures;
  const next = by(here, there, d);
  const before = d.lightBefore;
  if (before) {
    const became = by(there, here, before);
    // What was changed since then is the user's own.
    for (const key of MEASURES) if (d[key] === became[key]) next[key] = before[key];
  }
  const back = same(by(there, here, next), measures(d));
  return { ...d, ...next, light, lightBefore: back ? null : measures(d) };
}
