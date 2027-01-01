// A picture and a text on a pot: flat outlines that are bent around the wall, whatever its
// shape, and raised, engraved, or parts of their own for other colours.
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { signedArea, type Art } from "../kit/print/outline.ts";
import { trace, type PictureOptions, type Pixels } from "../kit/print/picture.ts";
import { FONTS, textArt } from "../kit/print/text.ts";
import type { Design } from "./design.ts";
import type { Closed } from "./openings.ts";
import { standsOut, surface } from "./surface.ts";
import { TURN } from "./turn.ts";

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
  const raw = (typeof from === "object" && from !== null ? from : {}) as Record<string, unknown>;
  const out = { ...usual };
  if (typeof raw.what === "string") {
    if (!picture) out.what = raw.what.slice(0, LONGEST_TEXT);
    // Never an address that something would be loaded from.
    else if (/^data:image\/(png|webp);base64,/.test(raw.what) && raw.what.length < LARGEST_PICTURE)
      out.what = raw.what;
  }
  for (const [name, [min, max]] of Object.entries(MARK_LIMITS)) {
    const key = name as MarkNumber;
    const v = raw[key];
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const inside = Math.min(max, Math.max(min, v));
    out[key] = key === "colours" || key === "times" ? Math.round(inside) : inside;
  }
  out.font = FONTS.find((f) => f.value === raw.font)?.value ?? usual.font;
  out.convert = CONVERTS.find((c) => c === raw.convert) ?? usual.convert;
  out.look = LOOKS.find((l) => l === raw.look) ?? usual.look;
  // Before there was a choice they were the picture's own.
  if (typeof raw.convert === "string")
    out.colourFrom = COLOURS_FROM.find((c) => c === raw.colourFrom) ?? "picture";
  if (typeof raw.invert === "boolean") out.invert = raw.invert;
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

/** What a picture was turned into last. */
const traced = new WeakMap<Pixels, { of: string; art: Art | undefined }>();

function artOf(d: Design, m: Mark, pixels: Pixels | undefined): Art | undefined {
  if (!pixels) return textArt(m.what.trim(), m.font);
  // One that changes along the spool has no colour a picture could count on.
  const steady = d.filaments.filter((f) => f.cycle.length < 2);
  const from = (steady.length > 0 ? steady : d.filaments).map((f) => f.colour);
  const options: PictureOptions = {
    convert: m.convert,
    colourFrom: m.colourFrom,
    colours: m.colours,
    background: true,
    channel: "brightness",
    invert: m.invert,
    brightness: 0,
    contrast: 0,
    autoThreshold: true,
    threshold: 50,
    steps: 4,
    dots: 32,
    dotShape: "round",
    detail: 300,
    blur: 1,
    simplify: 0.3,
    speck: 3,
    fillHoles: false,
    trim: true,
    cropLeft: 0,
    cropRight: 0,
    cropTop: 0,
    cropBottom: 0,
  };
  // Tracing takes a while, and most changes of a design leave the picture as it is.
  const of = JSON.stringify([options, from]);
  const last = traced.get(pixels);
  if (last?.of === of) return last.art;
  const art = trace(pixels, options, from);
  traced.set(pixels, { of, art });
  return art;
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
      path: polygons
        .map((p) => {
          const at = p.map(
            ([x, y]) => `${Math.round((x - art.x0) * scale)} ${Math.round((art.y1 - y) * scale)}`,
          );
          return `M${at.join("L")}Z`;
        })
        .join(""),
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
  const { CrossSection, Manifold } = kernel;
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
        const w = TURN * world;
        [p[0], p[1], p[2]] = [r * Math.sin(w), -r * Math.cos(w), s.z(a, v)];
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

  const flats = art.layers.map(({ polygons, depth, colour }) => {
    const mm = polygons
      .filter((p) => signedArea(p) !== 0)
      .map((p) =>
        p.map(([x, y]): [number, number] => [
          (x - (art.x0 + art.x1) / 2) * scale,
          (y - (art.y0 + art.y1) / 2) * scale,
        ]),
      );
    return { flat: new CrossSection(mm), depth, colour };
  });
  const coloured = pixels !== undefined && m.convert === "colours";
  // The later colours cover the earlier ones.
  const seen = coloured
    ? flats.map((f, i) => ({
        ...f,
        flat: flats.slice(i + 1).reduce((rest, over) => rest.subtract(over.flat), f.flat),
      }))
    : flats;
  const some = seen.filter((f) => !f.flat.isEmpty());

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
    const raised = () =>
      around(
        bent(
          flat,
          (r) => r - ROOT,
          (r) => r + top + far,
        ),
      );
    const sunk = () =>
      around(
        bent(
          flat,
          (r) => r - far,
          (r) => r + beyond,
        ),
      );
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
