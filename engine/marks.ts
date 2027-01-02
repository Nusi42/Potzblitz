// A picture and a text on a pot: flat outlines that are bent around the wall, whatever its
// shape, and raised, engraved, or parts of their own for other colours.
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { flatsOf } from "../kit/print/flats.ts";
import { pathOf, type Art } from "../kit/print/outline.ts";
import { isKeptPicture, tracedOnce, usualPicture, type Pixels } from "../kit/print/picture.ts";
import { FONTS, textArt } from "../kit/print/text.ts";
import { choicesIn, numbersIn, oneOf, record, textIn, yes } from "../kit/work/read.ts";
import type { Design } from "./design.ts";
import type { Closed } from "./openings.ts";
import { behindFace } from "./shell.ts";
import { standsOut, surface } from "./surface.ts";
import { placeAt, TURN } from "./turn.ts";

export const LOOKS = ["raised", "engraved", "inlay", "raisedPart"] as const;
/** What the four looks are made of: it stands out or is cut in, in a filament of its own or not. */
export const isRaised = (look: Mark["look"]): boolean => look === "raised" || look === "raisedPart";
export const hasOwn = (look: Mark["look"]): boolean => look === "raisedPart" || look === "inlay";
export const lookOf = (raised: boolean, own: boolean): Mark["look"] =>
  raised ? (own ? "raisedPart" : "raised") : own ? "inlay" : "engraved";
export const CONVERTS = ["shape", "edges", "dots", "steps", "colours"] as const;

export const COLOURS_FROM = ["filaments", "picture"] as const;

export interface Mark {
  /** The picture as a data: address, or the text; empty for none. */
  what: string;
  font: (typeof FONTS)[number]["value"];
  convert: (typeof CONVERTS)[number];
  invert: boolean;
  /** What a picture is split into: the filaments there are, or colours of its own. */
  colourFrom: (typeof COLOURS_FROM)[number];
  /** At most so many colours, wherever they come from. */
  colours: number;
  look: (typeof LOOKS)[number];
  /** Its height, and how far it stands out or goes in, in mm. */
  size: number;
  depth: number;
  /** Where its middle is: degrees to the right of the front, and a part of the height. */
  around: number;
  up: number;
  /** How often it goes around. */
  times: number;
}
const MARK: Mark = {
  what: "",
  font: "rounded",
  convert: "shape",
  invert: false,
  colourFrom: "filaments",
  colours: 4,
  look: "raised",
  size: 50,
  depth: 0.8,
  around: 0,
  up: 0.5,
  times: 1,
};
export const NO_PICTURE: Mark = { ...MARK, size: 45, up: 0.4 };
export const NO_TEXT: Mark = { ...MARK, size: 16, up: 0.8 };
export const MARK_LIMITS = {
  colours: [2, 8],
  size: [4, 300],
  depth: [0.2, 5],
  around: [-180, 180],
  up: [0, 1],
  times: [1, 24],
} as const satisfies Partial<Record<keyof Mark, readonly [number, number]>>;
export type MarkNumber = keyof typeof MARK_LIMITS;

const LONGEST_TEXT = 200;
const LARGEST_PICTURE = 4_000_000;

/** A mark from anywhere: what is missing or cannot be is as in `usual`. */
export function toMark(from: unknown, usual: Mark, picture: boolean): Mark {
  const raw = record(from);
  const out = {
    ...usual,
    ...numbersIn(raw, MARK_LIMITS, usual, ["colours", "times"]),
    font: oneOf(
      FONTS.map((f) => f.value),
      raw.font,
      usual.font,
    ),
    ...choicesIn(raw, { convert: CONVERTS, look: LOOKS }, usual),
    invert: yes(raw.invert, usual.invert),
  };
  if (!picture) out.what = textIn(raw.what, LONGEST_TEXT, usual.what);
  // Never an address that something would be loaded from.
  else if (typeof raw.what === "string" && isKeptPicture(raw.what, LARGEST_PICTURE))
    out.what = raw.what;
  // Before there was a choice they were the picture's own.
  if (typeof raw.convert === "string")
    out.colourFrom = oneOf(COLOURS_FROM, raw.colourFrom, "picture");
  return out;
}

/** What is left of the wall behind something engraved or let in, in mm. */
const BEHIND = 0.8;
/** How far a raised mark reaches into the wall, so that both are one. */
const ROOT = 0.5;

/** How deep a mark really goes. */
export const depthOf = (d: Design, m: Mark): number =>
  d.solid || isRaised(m.look) ? m.depth : Math.min(m.depth, Math.max(0.2, d.wall - BEHIND));

export interface Marked {
  pot: Manifold;
  /** Parts of their own, in the place they have in the pot. */
  own: { solid: Manifold; colour?: string }[];
}

/** The filaments that a picture may count on: one that changes along the spool has no colour. */
export const steady = (d: Pick<Design, "filaments">): Design["filaments"] => {
  const some = d.filaments.filter((f) => f.cycle.length < 2);
  return some.length > 0 ? some : d.filaments;
};

function artOf(d: Design, m: Mark, pixels: Pixels | undefined): Art | undefined {
  if (!pixels) return textArt(m.what.trim(), m.font);
  const from = steady(d).map((f) => f.colour);
  const { convert, colourFrom, colours, invert } = m;
  return tracedOnce(pixels, usualPicture({ convert, colourFrom, colours, invert }), from);
}

/** A mark as it lies flat, for a drawing of the wall: as an SVG path, down from its top. */
export interface Flat {
  /** How wide and high the paths are. */
  size: readonly [wide: number, high: number];
  shapes: { path: string; colour?: string }[];
}
/** The longer side of a flat mark. */
const FLAT = 1000;
export function flatOf(d: Design, m: Mark, pixels: Pixels | undefined): Flat | undefined {
  const art = m.what.trim() === "" ? undefined : artOf(d, m, pixels);
  if (!art) return undefined;
  const scale = FLAT / Math.max(art.x1 - art.x0, art.y1 - art.y0);
  return {
    size: [(art.x1 - art.x0) * scale, (art.y1 - art.y0) * scale],
    shapes: art.layers.map(({ polygons, colour }) => ({
      path: pathOf(polygons, 0, (x, y) => [(x - art.x0) * scale, (art.y1 - y) * scale]),
      ...(colour === undefined ? {} : { colour }),
    })),
  };
}

const sizeOf = (art: Art) => [art.x1 - art.x0, art.y1 - art.y0] as const;
/**
 * How large a mark of this width and height gets and where its middle is: `z` and `half` its
 * height in mm, `wide` half its width as a part of the way around.
 */
export function placed(d: Design, m: Mark, [wide, high]: Flat["size"]) {
  // Neither beyond the rim and the foot, nor into the next one around.
  const middle = Math.max(1, surface(d).base(m.around / 360, m.up));
  const room = (0.94 * TURN * middle) / m.times;
  const scale = Math.min(Math.min(m.size, 0.94 * d.height) / high, room / wide);
  const half = (high * scale) / 2;
  const z = Math.min(d.height - half - 1, Math.max(half + 1, m.up * d.height));
  return { middle, scale, half, z, wide: (wide * scale) / 2 / (TURN * middle) };
}

/** Where openings would leave a mark without a wall behind it. */
export function covers(d: Design, m: Mark, pixels: Pixels | undefined): Closed[] {
  const art = m.what.trim() === "" ? undefined : artOf(d, m, pixels);
  if (!art) return [];
  const { half, z, wide } = placed(d, m, sizeOf(art));
  return Array.from({ length: m.times }, (_, i) => ({
    a: m.around / 360 + i / m.times,
    z,
    wide,
    high: half,
  }));
}

/** Puts a mark on the pot. `pixels` are those of a picture, `step` the size of the triangles. */
export function marked(
  kernel: Kernel,
  d: Design,
  pot: Manifold,
  m: Mark,
  pixels: Pixels | undefined,
  step: number,
): Marked {
  if (m.what.trim() === "") return { pot, own: [] };
  const art = artOf(d, m, pixels);
  if (!art) throw new Error("There is nothing to print in this picture or text.");
  const { Manifold } = kernel;
  const s = surface(d);
  const deep = depthOf(d, m);

  const { middle, scale, z } = placed(d, m, sizeOf(art));

  /** Bends what lies flat, its height from 0 to 1, around the pot. */
  const bent = (
    flat: CrossSection,
    from: (r: number, v: number, a: number) => number,
    to: typeof from,
  ) =>
    flat
      .extrude(1)
      .refineToLength(Math.max(0.8, step))
      .warp((p) => {
        const v = Math.min(1, Math.max(0, (p[1] + z) / d.height));
        const world = m.around / 360 + p[0] / (TURN * middle);
        const a = s.back(world, v);
        const base = s.base(a, v);
        const r = p[2] < 0.5 ? from(base, v, a) : to(base, v, a);
        [p[0], p[1], p[2]] = placeAt(world, r, s.z(a, v));
      });
  const around = (one: Manifold) =>
    m.times === 1
      ? one
      : Manifold.union(
          Array.from({ length: m.times }, (_, i) => one.rotate([0, 0, (360 * i) / m.times])),
        );
  /** The pattern of the wall ends below a raised mark. */
  const top = standsOut(d);
  const beyond = top + 2;

  const [x, y] = [(art.x0 + art.x1) / 2, (art.y0 + art.y1) / 2];
  const some = flatsOf(kernel, art, {
    move: (p) => [(p[0] - x) * scale, (p[1] - y) * scale],
    // Cut apart, bent layers would have seams between them.
    steps: "inside",
  });
  const coloured = pixels !== undefined && m.convert === "colours";

  const own: Marked["own"] = [];
  let out = pot;
  const look =
    coloured && m.look === "raised"
      ? "raisedPart"
      : coloured && m.look === "engraved"
        ? "inlay"
        : m.look;
  for (const { flat, depth, colour } of some) {
    const far = deep * depth;
    const raised = () => {
      const behind = behindFace(kernel, d, ROOT, step);
      const letters = around(
        bent(
          flat,
          (r) => r - ROOT,
          (r) => r + top + far,
        ),
      );
      // Or it would stand out on the inside, too.
      return behind ? letters.subtract(behind) : letters;
    };
    const sunk = () => {
      const behind = behindFace(kernel, d, far, step);
      const cutter = around(
        bent(
          flat,
          // What is behind the face ends it below.
          (r, v, a) => (behind ? s.outer(a, v) - d.wall : r - far),
          (r) => r + beyond,
        ),
      );
      return behind ? cutter.subtract(behind) : cutter;
    };
    switch (look) {
      case "raised":
        out = out.add(raised());
        break;
      case "engraved":
        out = out.subtract(sunk());
        break;
      case "raisedPart": {
        const solid = raised();
        out = out.subtract(solid);
        own.push({ solid, ...(colour === undefined ? {} : { colour }) });
        break;
      }
      case "inlay": {
        const cutter = sunk();
        const solid = out.intersect(cutter);
        out = out.subtract(cutter);
        own.push({ solid, ...(colour === undefined ? {} : { colour }) });
      }
    }
  }
  if (coloured) return { pot: out, own };
  // Steps of depth are one part.
  const [first] = own;
  return {
    pot: out,
    own: first ? [{ solid: Manifold.union(own.map((o) => o.solid)) }] : [],
  };
}

/**
 * Puts the picture and then the text on the pot, each by itself, as one that fails leaves the
 * other: `attempt` runs them. What has a filament of its own comes with its name.
 */
export function bothMarked(
  kernel: Kernel,
  d: Design,
  onto: Manifold,
  pixels: Pixels | undefined,
  step: number,
  attempt: (work: () => void) => unknown,
): { pot: Manifold; own: ({ name: "picture" | "text" } & Marked["own"][number])[] } {
  let pot = onto;
  const own: ReturnType<typeof bothMarked>["own"] = [];
  for (const name of ["picture", "text"] as const)
    attempt(() => {
      const done = marked(kernel, d, pot, d[name], name === "picture" ? pixels : undefined, step);
      pot = done.pot;
      // A text goes over the picture.
      if (name === "text")
        for (const m of own) for (const o of done.own) m.solid = m.solid.subtract(o.solid);
      own.push(...done.own.map((o) => ({ name, ...o })));
    });
  return { pot, own };
}
