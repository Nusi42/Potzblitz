// The catalogue: designs to begin with. Each is only data, so all of them can be changed in
// every way. Names are the same in all languages.
import { DRAWINGS } from "./drawings.ts";
import { plain, WEARS, type Wears } from "./filaments.ts";
import { DEFAULTS, toDesign, type Design } from "./design.ts";

/** The outlines, by the vessels they are known from: radii from the foot to the rim. */
export const OUTLINES = {
  cylinder: [1, 1, 1, 1, 1, 1, 1, 1, 1],
  pot: [0.72, 0.755, 0.79, 0.825, 0.86, 0.895, 0.93, 0.965, 1],
  cone: [0.5, 0.5625, 0.625, 0.6875, 0.75, 0.8125, 0.875, 0.9375, 1],
  bowl: [0.45, 0.68, 0.82, 0.9, 0.95, 0.98, 1, 1, 0.98],
  tub: [0.8, 0.93, 0.98, 1, 1, 0.99, 0.96, 0.92, 0.88],
  ball: [0.55, 0.8, 0.93, 0.99, 1, 0.97, 0.9, 0.78, 0.62],
  egg: [0.5, 0.76, 0.91, 0.99, 1, 0.96, 0.87, 0.75, 0.6],
  tulip: [0.55, 0.8, 0.95, 1, 0.95, 0.85, 0.78, 0.8, 0.92],
  bell: [0.5, 0.52, 0.56, 0.6, 0.65, 0.71, 0.79, 0.89, 1],
  hourglass: [1, 0.88, 0.74, 0.63, 0.6, 0.63, 0.74, 0.88, 1],
  trumpet: [0.6, 0.5, 0.42, 0.38, 0.38, 0.42, 0.52, 0.72, 1],
  beaker: [0.75, 0.64, 0.57, 0.54, 0.53, 0.55, 0.62, 0.77, 1],
  bottle: [0.7, 0.95, 1, 0.92, 0.65, 0.36, 0.28, 0.27, 0.32],
  gourd: [0.65, 0.95, 1, 0.82, 0.5, 0.62, 0.66, 0.45, 0.32],
  plum: [0.5, 0.56, 0.64, 0.75, 0.88, 0.98, 0.98, 0.7, 0.38],
  amphora: [0.38, 0.54, 0.72, 0.9, 1, 0.93, 0.6, 0.42, 0.52],
  baluster: [0.62, 0.55, 0.68, 0.9, 1, 0.92, 0.65, 0.5, 0.66],
  moon: [0.42, 0.74, 0.91, 0.99, 1, 0.97, 0.87, 0.66, 0.42],
  urn: [0.55, 0.42, 0.55, 0.82, 0.97, 1, 0.93, 0.85, 0.96],
  goblet: [0.75, 0.42, 0.32, 0.48, 0.78, 0.94, 1, 1, 0.97],
  drop: [0.6, 0.9, 1, 0.94, 0.78, 0.58, 0.42, 0.32, 0.28],
  diamond: [0.45, 0.6, 0.75, 0.9, 1, 0.9, 0.8, 0.7, 0.6],
  waves: [0.8, 0.98, 0.86, 0.72, 0.84, 1, 0.88, 0.72, 0.86],
  pagoda: [0.9, 1, 0.68, 0.88, 0.6, 0.78, 0.52, 0.68, 0.74],
  flask: [0.94, 1, 1, 1, 1, 0.98, 0.72, 0.36, 0.36],
  canister: [0.96, 1, 1, 1, 1, 1, 0.99, 0.95, 0.84],
  tray: [0.93, 0.95, 0.96, 0.97, 0.98, 0.99, 1, 1, 1],
} satisfies Record<string, number[]>;

export const KINDS = [
  "classic",
  "grooves",
  "geometric",
  "woven",
  "openwork",
  "nature",
  "wild",
  "faces",
  "colourful",
  "lopsided",
  "drawn",
  "joined",
] as const;
export type Kind = (typeof KINDS)[number];
export interface Style {
  name: string;
  kind: Kind;
  design: Design;
}

/** A design where it is not as usual. */
export type Own = Partial<Omit<Design, "outline" | "style" | "filaments" | "wears">> & {
  /** Its filaments, that of the pot first, and which of them a place on the pot has. */
  colours?: string[];
  wears?: Partial<Wears>;
};
/** A design by its outline; the size is the widest diameter by the height, in mm. */
export const designed = (
  name: string,
  outline: readonly number[],
  diameter: number,
  height: number,
  { colours, wears, ...own }: Own,
): Design =>
  toDesign({
    ...{ ...DEFAULTS, aroundWater: "same", hangStrong: true, ...own },
    ...{ style: name, diameter, height, outline },
    ...(colours ? { filaments: colours.map(plain) } : {}),
    wears: { ...WEARS, ...wears },
  });
const style = (
  kind: Kind,
  name: string,
  outline: keyof typeof OUTLINES,
  diameter: number,
  height: number,
  own: Own = {},
): Style => ({
  name,
  kind,
  design: designed(name, OUTLINES[outline], diameter, height, own),
});
const edged = { smooth: false } as const;

const PATTERN = { pattern: 1 } as const;
export const [CREAM, INK, GOLD, COPPER, WALNUT] = [
  ...(["#f4efe6", "#26282b", "#d3a13f", "#b8693d", "#6b4a34"] as const),
];
export const [SAGE, TEAL, NAVY, CRIMSON, ROSE] = [
  "#7f9672",
  "#1f7a78",
  "#24406b",
  "#b3283a",
  "#e3a4ab",
];
const [TERRACOTTA, SAND] = ["#c4694a", "#d9bf94"];

export const CATALOGUE: readonly Style[] = [
  // Known for centuries, by their outline alone.
  style("classic", "Terracotta", "pot", 130, 120, { water: "saucer" }),
  style("classic", "Meiping", "plum", 110, 190),
  style("classic", "Double Gourd", "gourd", 110, 190),
  style("classic", "Moon Jar", "moon", 160, 155),
  style("classic", "Amphora", "amphora", 120, 210),
  style("classic", "Baluster", "baluster", 115, 200),
  style("classic", "Gu Beaker", "beaker", 115, 210),
  style("classic", "Pear Bottle", "bottle", 110, 200),
  style("classic", "Garden Urn", "urn", 150, 160, { texture: "flutes", count: 28, depth: 2 }),
  style("classic", "Goblet", "goblet", 130, 150),
  style("classic", "Bonsai Tray", "tray", 190, 48, {
    section: "polygon",
    sides: 4,
    sharp: 0.55,
    water: "saucer",
  }),
  style("classic", "Teardrop", "drop", 105, 200),
  style("classic", "Tulip Cup", "tulip", 120, 130),
  style("classic", "Pagoda", "pagoda", 125, 200, { section: "polygon", sides: 8, ...edged }),
  // Folds and grooves from the foot to the rim.
  style("grooves", "Doric", "cylinder", 110, 150, { texture: "flutes", count: 20, depth: 3.5 }),
  style("grooves", "Pinstripe", "canister", 130, 140, {
    ...{ texture: "ribs", count: 64, depth: 1.8, plain: 0.34 },
  }),
  style("grooves", "Corduroy", "pot", 130, 125, { texture: "ribs", count: 60, depth: 2 }),
  style("grooves", "Cupcake", "cone", 135, 105, {
    texture: "pleats",
    count: 36,
    depth: 5,
    rim: "waves",
    rimCount: 36,
    rimHeight: 2,
  }),
  style("grooves", "Tornado", "bell", 125, 190, {
    texture: "ribs",
    count: 18,
    depth: 5,
    twist: 200,
  }),
  style("grooves", "Soft Serve", "ball", 135, 125, {
    section: "wavy",
    sides: 7,
    sharp: 0.6,
    twist: 150,
  }),
  style("grooves", "Barber", "cylinder", 100, 170, {
    texture: "pleats",
    count: 12,
    depth: 5,
    twist: 270,
  }),
  style("grooves", "Seasick", "tub", 130, 140, { texture: "sway", count: 26, rows: 2, depth: 4 }),
  style("grooves", "Curtain Call", "bell", 135, 180, { texture: "drape", count: 14, depth: 8 }),
  style("grooves", "Beehive", "egg", 135, 140, { texture: "rings", rows: 10, depth: 5 }),
  style("grooves", "Vinyl", "bowl", 150, 100, { texture: "rings", rows: 26, depth: 1.6 }),
  style("grooves", "Rice Terrace", "bowl", 160, 115, { texture: "terraces", rows: 8, depth: 6 }),
  style("grooves", "Wobble", "cylinder", 120, 140, {
    texture: "ripples",
    count: 5,
    rows: 9,
    depth: 5,
  }),
  style("grooves", "Accordion", "hourglass", 125, 170, {
    texture: "rings",
    rows: 14,
    depth: 6,
    section: "polygon",
    sides: 6,
  }),
  style("grooves", "Scallop Shell", "bowl", 155, 110, {
    section: "flower",
    sides: 16,
    sharp: 0.35,
    rim: "petals",
    rimCount: 16,
    rimHeight: 7,
  }),
  style("grooves", "Radiator", "pot", 125, 130, { section: "gear", sides: 18, sharp: 0.45 }),
  style("grooves", "Fusilli", "cylinder", 95, 200, {
    section: "star",
    sides: 3,
    sharp: 0.8,
    twist: 400,
  }),
  // Edges, corners and tiles.
  style("geometric", "Low Poly", "pot", 135, 130, {
    texture: "facets",
    count: 11,
    rows: 6,
    depth: 9,
  }),
  style("geometric", "Rough Diamond", "diamond", 145, 130, {
    texture: "gem",
    count: 10,
    rows: 4,
    depth: 0,
    ...edged,
  }),
  style("geometric", "Asteroid", "ball", 150, 135, {
    texture: "facets",
    count: 14,
    rows: 8,
    depth: 14,
    seed: 5,
  }),
  style("geometric", "Origami", "tub", 135, 150, { texture: "gem", count: 12, rows: 6, depth: 8 }),
  style("geometric", "Hex Nut", "cylinder", 125, 105, { section: "polygon", sides: 6 }),
  style("geometric", "Twisted Tower", "cylinder", 120, 200, {
    section: "polygon",
    sides: 4,
    twist: 90,
  }),
  style("geometric", "Triangle Trouble", "pot", 140, 150, {
    section: "polygon",
    sides: 3,
    twist: 60,
  }),
  style("geometric", "Square Dance", "cylinder", 135, 135, {
    section: "polygon",
    sides: 4,
    morph: "top",
  }),
  style("geometric", "Round Trip", "cylinder", 135, 135, {
    section: "polygon",
    sides: 4,
    morph: "bottom",
  }),
  style("geometric", "Chess Tower", "hourglass", 115, 160, {
    rim: "battlement",
    rimCount: 8,
    rimHeight: 12,
    texture: "bricks",
    count: 18,
    rows: 14,
    depth: 1.6,
  }),
  style("geometric", "Superstar", "pot", 150, 120, { section: "star", sides: 5, sharp: 0.85 }),
  style("geometric", "Starfruit", "egg", 140, 145, {
    section: "star",
    sides: 6,
    sharp: 0.9,
    twist: 45,
  }),
  style("geometric", "Pineapple Armour", "egg", 125, 160, {
    texture: "diamonds",
    count: 16,
    rows: 14,
    depth: 5,
  }),
  style("geometric", "Harlequin", "pot", 130, 135, {
    texture: "diamonds",
    count: 10,
    rows: 6,
    depth: 4,
  }),
  style("geometric", "Honey Trap", "tub", 135, 130, {
    texture: "honeycomb",
    count: 16,
    rows: 8,
    depth: 2.5,
  }),
  style("geometric", "Pixel Pot", "cylinder", 125, 120, {
    texture: "studs",
    count: 20,
    rows: 7,
    depth: 4,
  }),
  style("geometric", "Zigzag", "pot", 130, 140, {
    texture: "chevrons",
    count: 12,
    rows: 9,
    depth: 4,
  }),
  style("geometric", "Cogwheel", "cylinder", 130, 90, { section: "gear", sides: 12, sharp: 0.7 }),
  style("geometric", "Corkscrew Hex", "cone", 135, 165, {
    section: "polygon",
    sides: 6,
    twist: 120,
  }),
  style("geometric", "Labyrinth", "tub", 135, 135, {
    texture: "maze",
    count: 22,
    rows: 7,
    depth: 2.4,
    seed: 3,
  }),
  style("geometric", "Obelisk", "cone", 125, 195, { section: "polygon", sides: 5, ...edged }),
  // As if made of yarn, rope or cane.
  style("woven", "Grandma's Jumper", "tub", 135, 130, {
    texture: "knit",
    count: 24,
    rows: 13,
    depth: 4,
  }),
  style("woven", "Chunky Knit", "ball", 150, 130, {
    texture: "knit",
    count: 14,
    rows: 8,
    depth: 7,
  }),
  style("woven", "Picnic Basket", "pot", 145, 120, {
    texture: "weave",
    count: 14,
    rows: 14,
    depth: 4,
  }),
  style("woven", "Wicker", "tulip", 130, 150, {
    texture: "weave",
    count: 24,
    rows: 26,
    depth: 2.6,
  }),
  style("woven", "Chesterfield", "tub", 145, 125, {
    texture: "quilt",
    count: 10,
    rows: 8,
    depth: 7,
  }),
  style("woven", "Fishnet", "bottle", 115, 190, {
    texture: "lattice",
    count: 14,
    rows: 18,
    depth: 2.2,
  }),
  style("woven", "Garden Fence", "cylinder", 130, 125, {
    texture: "lattice",
    count: 9,
    rows: 6,
    depth: 4,
  }),
  style("woven", "Rope Coil", "bowl", 150, 105, {
    texture: "rings",
    rows: 13,
    depth: 3.2,
    section: "wavy",
    sides: 24,
    sharp: 0.08,
  }),
  style("woven", "Duvet", "ball", 150, 125, { texture: "quilt", count: 6, rows: 5, depth: 12 }),
  // Grown rather than made.
  style("nature", "Saguaro", "tub", 125, 160, { texture: "cactus", count: 14, rows: 9, depth: 11 }),
  style("nature", "Barrel Cactus", "ball", 145, 125, {
    texture: "cactus",
    count: 22,
    rows: 7,
    depth: 9,
  }),
  style("nature", "Pine Cone", "egg", 125, 155, {
    texture: "leaves",
    count: 11,
    rows: 9,
    depth: 9,
  }),
  style("nature", "Artichoke", "ball", 130, 130, {
    texture: "leaves",
    count: 7,
    rows: 6,
    depth: 13,
    rim: "zigzag",
    rimCount: 7,
    rimHeight: 9,
  }),
  style("nature", "Dragon Egg", "egg", 125, 160, {
    texture: "scales",
    count: 14,
    rows: 14,
    depth: 5,
  }),
  style("nature", "Mermaid", "amphora", 125, 200, {
    texture: "scales",
    count: 18,
    rows: 22,
    depth: 3,
  }),
  style("nature", "Bamboo", "cylinder", 95, 190, {
    texture: "bamboo",
    count: 9,
    rows: 4,
    depth: 5,
  }),
  style("nature", "Old Oak", "hourglass", 135, 150, {
    texture: "bark",
    count: 22,
    rows: 7,
    depth: 8,
    seed: 4,
  }),
  style("nature", "Pumpkin", "ball", 160, 115, { section: "flower", sides: 10, sharp: 0.55 }),
  style("nature", "Tulip", "tulip", 125, 140, {
    section: "flower",
    sides: 6,
    sharp: 0.3,
    morph: "top",
    rim: "petals",
    rimCount: 6,
    rimHeight: 20,
  }),
  style("nature", "Lotus", "bowl", 165, 100, {
    texture: "leaves",
    count: 8,
    rows: 3,
    depth: 12,
    rim: "petals",
    rimCount: 8,
    rimHeight: 14,
  }),
  style("nature", "Corn Cob", "egg", 105, 180, {
    texture: "bubbles",
    count: 16,
    rows: 24,
    depth: 5,
  }),
  style("nature", "Blackberry", "ball", 140, 125, {
    texture: "bubbles",
    count: 13,
    rows: 10,
    depth: 10,
  }),
  style("nature", "Golf Ball", "ball", 145, 130, {
    texture: "dimples",
    count: 20,
    rows: 13,
    depth: 3,
  }),
  style("nature", "Dry Lake", "bowl", 155, 110, {
    texture: "pebbles",
    count: 14,
    rows: 5,
    depth: 4,
  }),
  style("nature", "River Stones", "tub", 145, 130, {
    texture: "pebbles",
    count: 10,
    rows: 5,
    depth: 9,
    seed: 8,
  }),
  style("nature", "Giraffe", "trumpet", 125, 210, {
    texture: "pebbles",
    count: 9,
    rows: 10,
    depth: 3,
    seed: 2,
  }),
  style("nature", "Big Wave", "tub", 140, 135, {
    texture: "seigaiha",
    count: 10,
    rows: 9,
    depth: 3,
  }),
  style("nature", "Sea Urchin", "ball", 150, 110, {
    texture: "cactus",
    count: 28,
    rows: 14,
    depth: 6,
  }),
  style("nature", "Clover", "pot", 150, 115, { section: "flower", sides: 4, sharp: 0.85 }),
  // What a potter's wheel cannot do.
  style("wild", "Nervous System", "tulip", 135, 160, {
    texture: "cracks",
    count: 11,
    rows: 7,
    depth: 4,
    seed: 6,
  }),
  style("wild", "Kintsugi", "moon", 150, 150, {
    texture: "cracks",
    count: 5,
    rows: 4,
    depth: 2,
    seed: 12,
  }),
  style("wild", "Meteorite", "ball", 150, 130, {
    texture: "hammered",
    count: 11,
    rows: 6,
    depth: 8,
    seed: 9,
  }),
  style("wild", "Coppersmith", "goblet", 135, 150, {
    texture: "hammered",
    count: 26,
    rows: 16,
    depth: 2.4,
  }),
  style("wild", "Galaxy", "bowl", 160, 120, {
    section: "wavy",
    sides: 5,
    sharp: 0.8,
    twist: 220,
    morph: "top",
  }),
  style("wild", "Dancing Dress", "bell", 150, 185, {
    section: "wavy",
    sides: 9,
    sharp: 0.7,
    morph: "top",
    twist: 60,
    rim: "waves",
    rimCount: 9,
    rimHeight: 10,
  }),
  style("wild", "Heartthrob", "pot", 150, 110, { section: "heart" }),
  style("wild", "Drama Queen", "trumpet", 150, 210, {
    section: "flower",
    sides: 8,
    sharp: 0.7,
    morph: "top",
    rim: "petals",
    rimCount: 8,
    rimHeight: 16,
  }),
  style("wild", "Surfboard", "tub", 170, 130, { section: "oval", sharp: 0.85, twist: 40 }),
  style("wild", "Slipstream", "tub", 160, 125, { section: "drop", rim: "slant", rimHeight: 30 }),
  style("wild", "Double Vision", "waves", 120, 200, { section: "oval", sharp: 0.7, twist: 180 }),
  style("wild", "Starry Night", "tub", 135, 135, {
    texture: "stars",
    count: 12,
    rows: 6,
    depth: 3,
  }),
  style("wild", "Ruffle Shuffle", "waves", 125, 190, {
    texture: "ripples",
    count: 9,
    rows: 12,
    depth: 5,
    twist: 90,
  }),
  style("wild", "Crown", "pot", 140, 110, {
    rim: "zigzag",
    rimCount: 9,
    rimHeight: 26,
    texture: "studs",
    count: 9,
    rows: 3,
    depth: 5,
  }),
  style("wild", "Guillotine", "cylinder", 120, 130, {
    rim: "slant",
    rimHeight: 55,
    section: "polygon",
    sides: 8,
  }),
  style("wild", "DNA", "waves", 105, 210, { section: "star", sides: 2, sharp: 1, twist: 360 }),
  // Light comes through; an inner pot holds the soil.
  style("openwork", "Net Profit", "tub", 135, 120, {
    open: "diamonds",
    openCount: 20,
    openRows: 9,
    bar: 2.6,
  }),
  style("openwork", "Beehive Lounge", "ball", 145, 125, {
    open: "honeycomb",
    openCount: 16,
    openRows: 7,
    bar: 3,
  }),
  style("openwork", "Jailbird", "cylinder", 125, 130, {
    open: "slots",
    openCount: 24,
    openRows: 1,
    bar: 5,
  }),
  style("openwork", "Whirlwind", "tulip", 140, 140, {
    open: "slots",
    openCount: 22,
    openRows: 1,
    bar: 5,
    twist: 90,
  }),
  style("openwork", "Swiss Cheese", "pot", 140, 125, {
    open: "rounds",
    openCount: 12,
    openRows: 6,
    bar: 4,
  }),
  style("openwork", "Hedge Fund", "bowl", 155, 110, {
    open: "leaves",
    openCount: 18,
    openRows: 4,
    bar: 2.4,
    twist: 25,
  }),
  style("openwork", "Lantern", "pot", 135, 140, {
    section: "polygon",
    sides: 6,
    open: "slots",
    openCount: 18,
    openRows: 3,
    bar: 5,
  }),
  style("openwork", "Trellis", "tub", 170, 110, {
    section: "oval",
    sharp: 0.6,
    open: "diamonds",
    openCount: 22,
    openRows: 6,
    bar: 3,
  }),
  // A plain foot, to be printed in another colour with a hidden tray.
  style("grooves", "Dipped", "cylinder", 125, 125, {
    texture: "ribs",
    count: 48,
    depth: 2.5,
    plain: 0.37,
  }),
  style("grooves", "Knee Socks", "tub", 135, 130, {
    texture: "sway",
    count: 30,
    rows: 3,
    depth: 3,
    plain: 0.45,
  }),
  // They look back.
  style("faces", "Happy", "tub", 140, 125, { texture: "happy", depth: 4 }),
  style("faces", "Sleepyhead", "ball", 145, 125, { texture: "sleepy", depth: 4 }),
  style("faces", "Monday Morning", "cylinder", 125, 130, { texture: "grumpy", depth: 4 }),
  style("faces", "Cat", "tub", 140, 120, {
    texture: "cat",
    depth: 3.5,
    rim: "ears",
    rimHeight: 34,
  }),
  // Two filaments and more: each brings its own, and where on the pot they are.
  style("colourful", "Gold Rush", "egg", 130, 160, {
    ...{ texture: "veins", count: 5, rows: 4, seed: 7, inlaid: true, wears: PATTERN },
    colours: [INK, GOLD],
  }),
  style("colourful", "Tuxedo", "plum", 115, 200, {
    ...{ texture: "ribs", count: 36, depth: 3, wears: PATTERN, colours: [COPPER, INK] },
  }),
  style("colourful", "Cow", "tub", 140, 125, {
    ...{ texture: "spots", count: 7, rows: 4, seed: 11, inlaid: true, wears: PATTERN },
    colours: [CREAM, INK],
  }),
  style("colourful", "Penthouse Floor", "tub", 140, 130, {
    ...{ texture: "terrazzo", count: 13, rows: 6, inlaid: true, wears: PATTERN },
    colours: [CREAM, TERRACOTTA, SAGE, GOLD],
  }),
  style("colourful", "Night Terrazzo", "bowl", 160, 110, {
    ...{ texture: "terrazzo", count: 18, rows: 6, seed: 4, inlaid: true, wears: PATTERN },
    colours: [INK, CREAM, ROSE, TEAL],
  }),
  style("colourful", "Paper Screen", "cylinder", 125, 135, {
    ...{ texture: "kumiko", count: 10, rows: 6, depth: 1.6, wears: PATTERN },
    colours: [CREAM, WALNUT],
  }),
  style("colourful", "Emerald City", "tub", 130, 130, {
    ...{
      texture: "kumiko",
      count: 14,
      rows: 8,
      depth: 1.4,
      wears: { pattern: 1, rim: 2, foot: 2 },
    },
    ...{ rimZone: 0.05, footZone: 0.05, colours: [TEAL, GOLD, INK] },
  }),
  style("colourful", "Safari", "pot", 140, 135, {
    ...{ texture: "pebbles", count: 10, rows: 7, depth: 2.4, wears: PATTERN },
    colours: [GOLD, TEAL],
  }),
  style("colourful", "Mountain Map", "ball", 145, 130, {
    ...{ texture: "contours", count: 4, rows: 3, seed: 5, inlaid: true, wears: PATTERN },
    colours: [SAGE, CREAM],
  }),
  style("colourful", "Sunset Facets", "bottle", 130, 190, {
    ...{
      texture: "gem",
      count: 9,
      rows: 8,
      depth: 7,
      stripes: "rings",
      stripeRows: 4,
      stripeWide: 1,
      stripesInTurn: true,
      colours: [NAVY, CRIMSON, TERRACOTTA, GOLD],
      wears: { stripes: 0 },
    },
  }),
  style("colourful", "Candy Cane", "bottle", 115, 200, {
    ...{ stripes: "upright", stripeCount: 7, stripeTurns: 0.6, colours: [CREAM, CRIMSON] },
  }),
  style("colourful", "Beach Hut", "cylinder", 125, 130, {
    ...{ stripes: "upright", stripeCount: 9, colours: [CREAM, NAVY], wears: { rim: 1 } },
    rimZone: 0.06,
  }),
  style("colourful", "Layer Cake", "tub", 140, 125, {
    ...{ stripes: "rings", stripeRows: 8, stripeWide: 1, stripesInTurn: true },
    ...{ rim: "waves", rimCount: 12, rimHeight: 5, colours: [CREAM, ROSE, WALNUT] },
  }),
  style("colourful", "Desert Strata", "ball", 150, 130, {
    ...{ stripes: "waves", stripeRows: 7, stripeCount: 2, stripeWide: 1, stripesInTurn: true },
    colours: [SAND, TERRACOTTA, WALNUT, CREAM],
  }),
  style("colourful", "Chess Club", "cylinder", 125, 125, {
    ...{ stripes: "checks", stripeCount: 8, stripeRows: 7, colours: [CREAM, INK] },
  }),
  style("colourful", "Honey Drip", "ball", 145, 125, {
    ...{ wears: { rim: 1 }, rimZone: 0.22, zoneEdge: "drips", zoneWaves: 11 },
    ...{ texture: "honeycomb", count: 14, rows: 8, depth: 1.6, colours: [CREAM, GOLD] },
  }),
  style("colourful", "Strawberry Milk", "tulip", 130, 140, {
    ...{ wears: { rim: 1, inside: 1 }, rimZone: 0.3, zoneEdge: "drips", zoneWaves: 9 },
    colours: [CREAM, ROSE],
  }),
  style("colourful", "Secret Garden", "bowl", 155, 110, {
    ...{ wears: { inside: 1 }, texture: "leaves", count: 9, rows: 4, depth: 8 },
    colours: [SAGE, GOLD],
  }),
  style("colourful", "Two-Tone Jumper", "tub", 140, 130, {
    ...{ texture: "knit", count: 22, rows: 12, depth: 3.5, stripes: "rings", stripeRows: 3 },
    ...{ stripeWide: 0.34, colours: [NAVY, CREAM] },
  }),
  style("colourful", "Ivy League", "cylinder", 125, 160, {
    ...{ texture: "vine", count: 3, rows: 8, depth: 2, wears: PATTERN, colours: [CREAM, SAGE] },
  }),
  style("colourful", "Porcelain", "moon", 155, 150, {
    ...{ texture: "drawn", drawing: DRAWINGS.scrolls, count: 6, rows: 3, inlaid: true },
    ...{ wears: { pattern: 1, rim: 1, foot: 1 }, rimZone: 0.04, footZone: 0.05 },
    colours: [CREAM, NAVY],
  }),
  // No two sides alike.
  style("lopsided", "Tipsy", "tub", 115, 175, { leaning: "lean", lean: 0.32, leanTo: 80 }),
  style("lopsided", "Slow Dance", "plum", 120, 210, {
    ...{ leaning: "sway", lean: 0.4, leanTo: 90, texture: "ribs", count: 26, depth: 2, twist: 60 },
  }),
  style("lopsided", "Banana", "bottle", 115, 210, { leaning: "bow", lean: 0.36, leanTo: 90 }),
  style("lopsided", "Windswept", "bell", 135, 185, {
    ...{ leaning: "lean", lean: 0.14, leanTo: 100, section: "wavy", sides: 8, sharp: 0.5 },
    ...{ morph: "top", rim: "slant", rimHeight: 25 },
  }),
  style("lopsided", "Pebble Beach", "ball", 160, 115, { section: "pebble" }),
  style("lopsided", "Driftstone", "egg", 145, 170, {
    ...{ section: "pebble", twist: 90, texture: "contours", count: 4, rows: 4, depth: 1.5 },
  }),
  style("lopsided", "Eye Catcher", "tub", 170, 120, { section: "lens" }),
  style("lopsided", "Propeller", "hourglass", 140, 190, { section: "lens", twist: 120 }),
  style("lopsided", "Half Dressed", "tub", 130, 150, {
    ...{ texture: "ribs", count: 48, depth: 2.4, plain: 0.18, plainTilt: 0.55 },
  }),
  style("lopsided", "Sash", "plum", 120, 200, {
    ...{ texture: "pleats", count: 40, depth: 3, plain: 0.3, plainTilt: 0.4, patternBelow: true },
    ...{ twist: 40, wears: PATTERN, colours: [INK, COPPER] },
  }),
  style("lopsided", "Hill Start", "tub", 140, 130, {
    ...{ wears: { foot: 1 }, footZone: 0.18, zoneEdge: "slant", zoneTilt: 0.45 },
    ...{ texture: "rings", rows: 30, depth: 1.2, colours: [CREAM, WALNUT] },
  }),
  style("lopsided", "Two-Faced", "egg", 135, 160, {
    ...{ stripes: "upright", stripeCount: 1, stripeAround: 45, stripeTurns: 0.25 },
    colours: [NAVY, GOLD],
  }),
  style("lopsided", "Bald Spot", "ball", 145, 130, {
    ...{ texture: "scales", count: 18, rows: 14, depth: 4, patternWide: 0.6, patternAround: 110 },
  }),
  style("lopsided", "Lone Vine", "bottle", 125, 205, {
    ...{
      texture: "vine",
      count: 1,
      rows: 9,
      depth: 2.4,
      wears: PATTERN,
      colours: [TERRACOTTA, SAGE],
    },
  }),
  style("lopsided", "Armchair", "ball", 165, 130, {
    ...{ rim: "slant", rimHeight: 50, texture: "ribs", count: 46, depth: 3 },
  }),
  // Made with the brush and the spray.
  style("drawn", "Climbing Rose", "tub", 135, 150, {
    ...{ texture: "drawn", drawing: DRAWINGS.garland, repeat: "diagonal", count: 7, strands: 2 },
    ...{ gap: 1, inlaid: true, wears: PATTERN, colours: [CREAM, SAGE, CRIMSON] },
  }),
  style("drawn", "Cherry Branch", "plum", 125, 205, {
    ...{ texture: "drawn", drawing: DRAWINGS.branch, repeat: "diagonal", count: 3, strands: 1 },
    ...{ gap: 2, inlaid: true, wears: PATTERN, colours: [NAVY, WALNUT, ROSE] },
  }),
  style("drawn", "Splash Zone", "cylinder", 130, 135, {
    ...{ texture: "drawn", drawing: DRAWINGS.splashes, repeat: "all", count: 3, rows: 1 },
    ...{ inlaid: true, wears: PATTERN, colours: [CREAM, TEAL, CRIMSON] },
  }),
  style("drawn", "Flower Power", "pot", 140, 125, {
    ...{ texture: "drawn", drawing: DRAWINGS.blossoms, count: 8, rows: 3, shift: 0.5 },
    ...{ inlaid: true, wears: PATTERN, colours: [TEAL, CREAM, GOLD] },
  }),
  style("drawn", "Falling Leaves", "ball", 150, 130, {
    ...{ texture: "drawn", drawing: DRAWINGS.ferns, repeat: "diagonal", count: 9, strands: 3 },
    ...{ gap: 0, depth: 2, wears: PATTERN, colours: [SAGE, CREAM] },
  }),
  style("drawn", "Lunch Break", "tub", 140, 120, {
    ...{ texture: "drawn", drawing: DRAWINGS.dashes, count: 9, rows: 4, shift: 0.4 },
    ...{ inlaid: true, wears: PATTERN, colours: [CREAM, NAVY, TERRACOTTA] },
  }),
  style("drawn", "Birthday", "cylinder", 125, 125, {
    ...{ texture: "drawn", drawing: DRAWINGS.confetti, count: 6, rows: 3, shift: 0.3 },
    ...{ inlaid: true, wears: PATTERN, colours: [CREAM, CRIMSON, TEAL, GOLD] },
  }),
  style("drawn", "Upstream", "bowl", 160, 115, {
    ...{ texture: "drawn", drawing: DRAWINGS.fish, repeat: "diagonal", count: 9, strands: 2 },
    ...{ gap: 1, inlaid: true, wears: PATTERN, colours: [NAVY, SAND] },
  }),
  style("drawn", "Doodle", "tub", 135, 130, {
    ...{ texture: "drawn", drawing: DRAWINGS.loops, repeat: "around", count: 7, rows: 3 },
    ...{ drawUp: 0.55, depth: 2.5 },
  }),
  style("drawn", "One Stroke", "moon", 150, 145, {
    ...{ texture: "drawn", drawing: DRAWINGS.brushwork, repeat: "once", count: 3, rows: 1 },
    ...{ inlaid: true, wears: PATTERN, colours: [CREAM, INK] },
  }),
  // What two patterns, cells, deep relief and a bowl with a pattern can do.
  style("grooves", "Skyline", "flask", 95, 210, {
    ...{ texture: "flutes", count: 44, depth: 3, plain: 0.72, patternBelow: true },
  }),
  style("grooves", "Handshake", "tub", 150, 130, {
    texture: "lenses",
    count: 14,
    rows: 2,
    depth: 5,
  }),
  style("grooves", "Zipper", "ball", 150, 135, { texture: "lenses", count: 24, rows: 1, depth: 4 }),
  style("woven", "Rope Trick", "cylinder", 125, 120, {
    ...{ texture: "rope", count: 50, rows: 13, depth: 3.2 },
  }),
  style("wild", "Moonshot", "bowl", 150, 115, { texture: "craters", count: 6, rows: 2, depth: 6 }),
  style("wild", "Do Not Hug", "pot", 120, 115, {
    texture: "thorns",
    count: 11,
    rows: 6,
    depth: 12,
  }),
  style("geometric", "Stock Exchange", "cylinder", 130, 135, {
    ...{ texture: "stepped", count: 8, rows: 6, depth: 6 },
  }),
  style("colourful", "Odyssey", "tub", 150, 135, {
    ...{ texture: "meander", count: 15, rows: 5, depth: 2.4, plain: 0.6 },
    ...{ rest: "flutes", restCount: 60 },
    ...{ colours: [NAVY, CREAM], wears: { pattern: 1 } },
  }),
  style("nature", "Rock Bottom", "tub", 150, 110, {
    ...{ section: "pebble", texture: "pebbles", count: 6, rows: 2, depth: 13, seed: 8 },
  }),
  style("openwork", "Bare Bones", "tub", 150, 130, {
    ...{ open: "cells", openCount: 18, openRows: 3, bar: 5, seed: 4 },
  }),
  style("openwork", "Cell Phone", "cylinder", 130, 130, {
    ...{ open: "cells", openCount: 13, openRows: 5, bar: 4.5 },
  }),
  style("openwork", "Half Open", "tulip", 145, 140, {
    ...{ open: "diamonds", openCount: 22, openRows: 9, bar: 2.6, openWithin: true },
    ...{ texture: "hammered", count: 20, rows: 14, depth: 0.6, plain: 0.2, plainTilt: 0.5 },
  }),
  style("faces", "Inner Peace", "cylinder", 125, 140, { texture: "calm", depth: 14 }),
  style("faces", "Saw Nothing", "cylinder", 125, 140, { texture: "unseen", depth: 14 }),
  style("faces", "Heard Nothing", "cylinder", 125, 140, { texture: "unheard", depth: 14 }),
  style("faces", "Said Nothing", "cylinder", 125, 140, { texture: "unsaid", depth: 14 }),
  style("lopsided", "Hatched", "pot", 135, 125, {
    ...{ texture: "cracks", count: 13, rows: 8, depth: 1.8, water: "wrap", trayPattern: true },
    // Like the lower half of a broken egg.
    ...{ cover: true, wrapEdge: "zigzag", wrapWaves: 9, wrapLow: 0.3, trayHigh: 0.16 },
    ...{ colours: [CREAM, SAGE], wears: { saucer: 1 } },
  }),
  style("lopsided", "Sidecar", "ball", 145, 125, {
    ...{ texture: "diamonds", count: 30, rows: 16, depth: 4, water: "wrap", trayHigh: 0.55 },
    ...{ cover: true, wrapThick: 3, wrapTurn: -85 },
    ...{ colours: [SAND, WALNUT], wears: { saucer: 1 } },
  }),
  style("lopsided", "Undertow", "tub", 150, 115, {
    ...{ texture: "pleats", count: 44, depth: 3.5, twist: 60, water: "wrap", trayHigh: 0.24 },
    ...{ cover: true, wrapEdge: "waves", wrapWaves: 5, wrapLow: 0.22, wrapFlare: 5 },
    ...{ colours: [INK, SAGE], wears: { saucer: 1 } },
  }),
  // A cup at the foot, and openings like funnels that a skin closes in the upper part.
  style("openwork", "Moat Point", "pot", 130, 130, {
    ...{ open: "honeycomb", openCount: 14, openRows: 6, bar: 2.4, water: "moat" },
    ...{ openNarrow: 0.5, openSkin: 0.65, wall: 5 },
  }),
  style("openwork", "Breathing Space", "tub", 140, 120, {
    ...{ open: "rounds", openCount: 16, openRows: 6, bar: 3, water: "moat", moatHigh: 0.16 },
    ...{ openNarrow: 0.6, openSkin: 0.6, wall: 5 },
  }),
  style("openwork", "Drip Castle", "cylinder", 125, 135, {
    ...{ open: "slots", openCount: 16, openRows: 2, bar: 7, water: "moat", moatHigh: 0.18 },
    ...{ openNarrow: 0.5, openSkin: 0.75, wall: 4.5, rim: "battlement", rimCount: 8, rimHeight: 9 },
  }),
  style("openwork", "Coral Reef", "ball", 145, 130, {
    ...{ open: "cells", openCount: 12, openRows: 5, bar: 3.5, seed: 9 },
    ...{ openNarrow: 0.7, openSkin: 1, wall: 6 },
  }),
  style("grooves", "High Tide", "cylinder", 120, 130, {
    ...{ texture: "flutes", count: 32, depth: 2.5, water: "moat" },
  }),
  style("colourful", "Switchback", "cylinder", 125, 135, {
    ...{ texture: "herringbone", count: 13, rows: 20, depth: 2.2, plain: 0.17 },
    ...{ colours: [INK, COPPER], wears: { foot: 1 }, footZone: 0.15 },
  }),
  style("nature", "Seed Pod", "egg", 140, 180, {
    ...{ texture: "hollows", count: 7, rows: 5, depth: 8, twist: 60 },
  }),
  style("lopsided", "Second Opinion", "tub", 140, 130, {
    ...{ texture: "lenses", count: 14, rows: 2, depth: 4, plain: 0.25, plainTilt: 0.45 },
    ...{ rest: "rings", restRows: 18 },
  }),
  style("lopsided", "Mixed Feelings", "cylinder", 125, 130, {
    ...{ texture: "stepped", count: 10, rows: 6, depth: 4, patternWide: 0.5, patternAround: 45 },
    ...{ rest: "ribs", restCount: 44 },
  }),
  // Open at the side, bent to arms, with arches around another pot, and in a piece of wood.
  style("wild", "Early Bird", "bowl", 120, 155, {
    ...{ form: "side", windowLow: 0.42, windowHigh: 0.46, windowWide: 0.68 },
    ...{ colours: [INK, COPPER], wears: { inside: 1 } },
  }),
  style("grooves", "Tuning Fork", "cylinder", 58, 180, {
    ...{ form: "arms", armGap: 22, armLow: 0.78, texture: "ribs", count: 26, depth: 1.8 },
  }),
  style("grooves", "Trident", "cylinder", 52, 190, {
    ...{ form: "arms", armCount: 3, armGap: 16, armLow: 0.78, armLow3: 0.56 },
    ...{ texture: "ribs", count: 24, depth: 1.6 },
  }),
  style("classic", "Organ Pipes", "cylinder", 42, 200, {
    ...{ form: "arms", armCount: 5, armGap: 8 },
    ...{ armLow: 0.84, armLow3: 0.68, armLow4: 0.52, armLow5: 0.36 },
  }),
  style("colourful", "Plus One", "cylinder", 90, 170, {
    ...{ open: "arches", arches: 2, archWide: 0.42, archDeep: 0.72, innerUp: 28 },
    ...{ texture: "ribs", count: 44, depth: 1.4, colours: [SAND, CREAM], wears: { inner: 1 } },
  }),
  style("nature", "Stumped", "pot", 115, 105, {
    ...{ texture: "facets", count: 9, rows: 5, depth: 2.5, seed: 4 },
    ...{ legs: "stump", legCount: 4, legHeight: 32, stumpUp: 0.55 },
    ...{ colours: ["#8d8c88", WALNUT], wears: { legs: 1 } },
  }),
  // Figures with arms and feet, boxes, small motifs, and things that grew.
  style("faces", "Free Hugs", "tub", 135, 125, { texture: "hug", depth: 9, legs: "feet" }),
  style("faces", "Hooray", "ball", 140, 125, { texture: "cheer", depth: 8, legs: "feet" }),
  style("faces", "Couch Potato", "egg", 150, 120, { texture: "sleepy", depth: 3, legs: "feet" }),
  style("faces", "Kitten Heels", "tub", 125, 120, {
    ...{ texture: "cat", depth: 2.5, legs: "feet", rim: "ears", rimHeight: 24 },
  }),
  style("classic", "Window Box", "tray", 230, 90, {
    ...{ section: "box", texture: "ribs", count: 80, depth: 2 },
  }),
  style("classic", "Loaf", "tub", 200, 95, { section: "box", sharp: 0.75 }),
  style("nature", "Herb Garden", "tray", 230, 95, {
    ...{ section: "box", texture: "mushrooms", count: 12, rows: 2, depth: 4 },
  }),
  style("nature", "Empty Nest", "bowl", 160, 95, {
    ...{ texture: "twigs", count: 24, rows: 14, depth: 8, seed: 3 },
  }),
  style("nature", "Barn Find", "cylinder", 125, 130, {
    ...{ texture: "grain", count: 30, rows: 4, depth: 1.8, seed: 5 },
  }),
  style("nature", "Deep Roots", "hourglass", 160, 140, {
    ...{ section: "flower", sides: 7, sharp: 0.7, morph: "bottom" },
    ...{ texture: "bark", count: 26, rows: 5, depth: 4 },
  }),
  style("nature", "Fairy Ring", "tub", 140, 125, {
    ...{ texture: "mushrooms", count: 9, rows: 3, depth: 4 },
    ...{ colours: [SAGE, CREAM], wears: PATTERN },
  }),
  style("colourful", "Sweetheart", "tub", 140, 130, {
    ...{ texture: "hearts", count: 9, rows: 4, depth: 3.5 },
    ...{ colours: [CREAM, CRIMSON], wears: PATTERN },
  }),
  style("colourful", "Night Shift", "ball", 150, 135, {
    ...{ texture: "moons", count: 9, rows: 5, depth: 2 },
    ...{ colours: [NAVY, GOLD], wears: PATTERN },
  }),
  style("wild", "Muddy Paws", "cylinder", 130, 120, {
    ...{ texture: "paws", count: 7, rows: 3, depth: 3 },
  }),
  style("wild", "Cooperage", "tub", 145, 150, {
    ...{ texture: "flutes", count: 20, depth: 1.6, stripes: "rings", stripeRows: 4 },
    ...{ stripeWide: 0.2, colours: [WALNUT, INK] },
  }),
  style("grooves", "Michelin", "cylinder", 125, 130, { texture: "rings", rows: 4, depth: 11 }),
  // Several pots that slide into each other.
  style("joined", "Wingmen", "cylinder", 140, 115, {
    ...{ around: 2, aroundWide: 0.85, aroundOut: 0, texture: "ribs", count: 48, depth: 2.5 },
  }),
  style("joined", "Daisy Chain", "pot", 120, 100, {
    ...{ around: 6, colours: [GOLD, CREAM], wears: { side: 1 } },
  }),
  style("joined", "Cloverleaf", "bowl", 130, 90, {
    ...{ around: 3, aroundWide: 1.1, texture: "lenses", count: 14, rows: 1, depth: 4 },
    ...{ colours: [SAGE] },
  }),
  style("joined", "Sidekick", "tub", 150, 130, {
    ...{ around: 1, aroundWide: 0.7, colours: [CREAM, NAVY], wears: { side: 1 } },
  }),
  style("joined", "Family Reunion", "tulip", 130, 110, { around: 8, aroundWide: 0.6 }),
  style("joined", "Four Seasons", "ball", 130, 115, {
    ...{ around: 4, aroundWide: 1, texture: "honeycomb", count: 15, rows: 7, depth: 2 },
  }),
];
