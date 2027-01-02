// Builds off the page's thread, so the page never stops.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { build, type Built, type PartName } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { arched, onFeet, onStump, settled, type Design } from "../engine/design.ts";
import { fitTest } from "../engine/fittest.ts";
import { flatOf, type Flat } from "../engine/marks.ts";
import { filamentsIn, fileOf, inPlace, type Format, type PrintBed } from "../engine/files.ts";
import { grouped } from "../engine/group.ts";
import { shell } from "../engine/shell.ts";
import { taken, type Taken } from "../engine/takes.ts";
import { leaned } from "../engine/surface.ts";
import { rimOf, thumb, THUMB } from "../engine/thumb.ts";
import { worn } from "../engine/filaments.ts";
import { painted } from "../engine/zones.ts";
import type { Painted } from "./paint.ts";
import { coloured } from "./wear.ts";
import { missingLetters } from "../kit/print/text.ts";
import { loadKernel, wasmOf } from "../kit/print/kernel.ts";
import { pixelsOf } from "../kit/ui/pictures.ts";
import { serve } from "../kit/work/serve.ts";
import type { ZipEntry } from "../kit/print/zip.ts";
import { forView, type Seen } from "./arranged.ts";

export type Request =
  | { do: "build"; design: Design }
  | { do: "save"; design: Design; name: string; format: Format; bed: PrintBed }
  | { do: "fit"; design: Design; name: string; format: Format; bed: PrintBed }
  | { do: "thumbs"; from: number; to: number }
  | { do: "looks"; designs: Design[]; tilt: number; rim: boolean };
/** What was built, its parts as the view needs them. */
export type Shaped = Omit<Built, "parts"> & {
  parts: Seen[];
  taken: Taken;
  /** The picture and the text as they lie flat, if there are any. */
  flat: Partial<Record<"picture" | "text", Flat>>;
  /** Letters of the text that its font lacks. */
  lacks: string[];
};
export interface Answers {
  build: Shaped;
  save: ZipEntry & { filaments: number };
  fit: ZipEntry;
  thumbs: Painted[];
  looks: Painted[];
}

const wasm = wasmOf(wasmUrl);
/** A fresh one each time, as what it is asked to build is never given back. */
const kernel = async () => loadKernel(await wasm);
/** The size of the triangles: as fine as a nozzle needs, but no more than a slicer can take. */
const fine = (d: Design) => Math.max(0.6, Math.max(d.diameter, d.height) / 260);
/** Arms are several pots to make and to bend, which would take too long as fine as others. */
const coarse = (d: Design) =>
  Math.max(1, Math.max(d.diameter, d.height) / 120) *
  (settled(d).form === "arms" ? 1.7 * Math.sqrt(d.armCount / 2) : 1);

/** The picture as it was read last: what it was turned into is kept with it. */
let read: { what: string; pixels: ReturnType<typeof pixelsOf> } | undefined;
const pixels = async ({ picture: { what } }: Design) => {
  if (!what) return undefined;
  if (read?.what !== what) read = { what, pixels: pixelsOf(what) };
  return read.pixels;
};
const make = async (d: Design, step: number) => build(await kernel(), d, step, await pixels(d));

/** Tracing a picture takes a while, so it is not done again for each move of it. */
let traced: { of: string; flat: Shaped["flat"] } | undefined;
async function flats(d: Design): Promise<Shaped["flat"]> {
  const still = { around: 0, up: 0, size: 0, depth: 0, times: 0 };
  const of = JSON.stringify([
    { ...d.picture, ...still },
    { ...d.text, ...still },
    d.filaments.map((f) => [f.colour, f.cycle]),
  ]);
  if (traced?.of !== of) {
    const picture = flatOf(d, d.picture, await pixels(d));
    const text = flatOf(d, d.text, undefined);
    traced = { of, flat: { ...(picture && { picture }), ...(text && { text }) } };
  }
  return traced.flat;
}

/** A small picture of the pot, or of its rim. */
async function pictured(design: Design, tilt?: number, rim = false): Promise<Painted> {
  const step = Math.max(design.diameter, design.height) / 70;
  // Openings are cut, which takes the kernel.
  if (
    design.open !== "none" ||
    ["wrap", "moat"].includes(design.water) ||
    grouped(design) ||
    onFeet(design) ||
    onStump(design) ||
    (design.form !== "top" && !design.solid)
  ) {
    const parts = build(
      await kernel(),
      {
        ...design,
        water: design.water === "wrap" || design.water === "moat" ? design.water : "none",
        aroundWater: "none",
      },
      step,
    ).parts;
    const shown = [
      ...(["saucer", "side"] as const),
      ...(onStump(design) ? (["legs"] as const) : []),
      // It is seen through them.
      ...(arched(design) ? (["inner"] as const) : []),
    ] as PartName[];
    const pot = parts
      .filter((p, i) => i === 0 || p.inPot || shown.includes(p.name))
      .map((p) => ({ ...p, positions: inPlace(p) }));
    const { all, of } = worn(pot, design);
    const picture = thumb(pot, THUMB, tilt);
    return new Set(of).size > 1
      ? { ...picture, colours: of.map((i) => all[i]?.colour ?? "") }
      : { light: picture.light };
  }
  const made = shell(design, step);
  const solid = { ...made, positions: leaned(design, made.positions) };
  if (coloured(design)) {
    const { parts, at } = painted(design);
    const picture = rim ? thumb([solid], 2 * THUMB, tilt, at) : thumb([solid], THUMB, tilt, at);
    const { all, of } = worn(parts, design);
    const colours = of.map((i) => all[i]?.colour ?? "");
    return rim
      ? { light: rimOf(picture.light, THUMB), which: rimOf(picture.which, THUMB), colours }
      : { ...picture, colours };
  }
  return {
    light: rim
      ? rimOf(thumb([solid], 2 * THUMB, tilt).light, THUMB)
      : thumb([solid], THUMB, tilt).light,
  };
}

async function answer(q: Request): Promise<Answers[Request["do"]]> {
  switch (q.do) {
    case "build": {
      const built = await make(q.design, coarse(q.design));
      return {
        ...built,
        parts: built.parts.map((part) => forView(part, q.design)),
        taken: taken(built.parts, q.design),
        flat: await flats(q.design),
        lacks: missingLetters(q.design.text.what, q.design.text.font),
      };
    }
    case "save": {
      const { parts } = await make(q.design, fine(q.design));
      const file = await fileOf(q.format, q.name, parts, q.bed, q.design);
      return { ...file, filaments: filamentsIn(parts, q.bed, q.design) };
    }
    case "fit":
      return fileOf(q.format, q.name, fitTest(await kernel(), q.design), q.bed, q.design);
    case "thumbs":
      return Promise.all(CATALOGUE.slice(q.from, q.to).map(({ design }) => pictured(design)));
    case "looks":
      return Promise.all(q.designs.map((design) => pictured(design, q.tilt, q.rim)));
  }
}

serve<Request, Answers>(answer);
