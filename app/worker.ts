// Builds off the page's thread, so the page never stops.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { build, type Built, type PartName } from "../engine/build.ts";
import { arched, notched, onFeet, onStump, settled, type Design } from "../engine/design.ts";
import { fitTest } from "../engine/fittest.ts";
import { flatOf, type Flat } from "../engine/marks.ts";
import { filamentsIn, fileOf, inPlace, type Format } from "../engine/files.ts";
import { grouped } from "../engine/group.ts";
import { lampAt } from "../engine/lamp.ts";
import { lamps, pots } from "../engine/lamps.ts";
import { shell } from "../engine/shell.ts";
import { LINE, taken, type Taken } from "../engine/takes.ts";
import { aside, leaned } from "../engine/surface.ts";
import { rimOf, thumb, THUMB, type Lit } from "../engine/thumb.ts";
import { CREAM, plain, usualOn, worn, type Filament } from "../engine/filaments.ts";
import { painted } from "../engine/zones.ts";
import type { Painted } from "./paint.ts";
import { coloured } from "./wear.ts";
import { passes } from "./shines.ts";
import { lettersNote } from "../kit/print/text.ts";
import { loadKernel, wasmOf } from "../kit/print/kernel.ts";
import { pixelStore } from "../kit/ui/pictures.ts";
import type { BedOfDesign } from "../kit/work/bed.ts";
import { serve } from "../kit/work/serve.ts";
import type { ZipEntry } from "../kit/print/zip.ts";
import { forView, type Seen } from "./arranged.ts";

export type Request =
  | { do: "build"; design: Design }
  | { do: "save"; design: Design; name: string; format: Format; bed: BedOfDesign }
  | { do: "fit"; design: Design; name: string; format: Format; bed: BedOfDesign }
  | { do: "thumbs"; light: boolean; from: number; to: number }
  | { do: "looks"; designs: Design[]; tilt: number; rim: boolean };
/** What was built, its parts as the view needs them. */
export type Shaped = Omit<Built, "parts"> & {
  parts: Seen[];
  taken: Taken;
  /** The picture and the text as they lie flat, if there are any. */
  flat: Partial<Record<"picture" | "text", Flat>>;
  /** Says which letters of the text its font lacks, if any. */
  letters: ReturnType<typeof lettersNote>;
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

const pictures = pixelStore();
/** Of the design's picture; undefined without one, or where it is damaged. */
const pixels = async ({ picture: { what } }: Design) =>
  what ? (await pictures([what])).get(what) : undefined;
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
    const seen = await pixels(d);
    const picture = seen && flatOf(d, d.picture, seen);
    const text = flatOf(d, d.text, undefined);
    traced = { of, flat: { ...(picture && { picture }), ...(text && { text }) } };
  }
  return traced.flat;
}

/** The light in a lamp, for a small picture; each of what is drawn is in one of the filaments. */
function litIn(d: Design, of: readonly (Filament | undefined)[]): Lit | undefined {
  if (!d.light) return undefined;
  const [usual = plain(CREAM)] = usualOn(true, true);
  return {
    ...{ at: lampAt(d), middle: (z) => aside(d, z), usual: 0.45 * d.diameter },
    through: (which, mm) => passes(of[which] ?? usual, mm),
    ...(d.solid && { wall: LINE }),
  };
}

/** A small picture of the pot, or of its rim. */
async function pictured(given: Design, tilt?: number, rim = false): Promise<Painted> {
  const as = settled(given);
  // A notch on the far side is not seen, and would have to be cut.
  const design = { ...as, notch: as.notch && Math.abs(as.notchAround) < 100 };
  const lit = design.light && { lit: true };
  const step = Math.max(design.diameter, design.height) / 70;
  // Openings are cut, which takes the kernel.
  if (
    design.open !== "none" ||
    ["wrap", "moat"].includes(design.water) ||
    grouped(design) ||
    onFeet(design) ||
    onStump(design) ||
    notched(design) ||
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
    const filaments = of.map((i) => all[i]);
    const several = new Set(of).size > 1;
    const light = litIn(design, several ? filaments : []);
    const picture = thumb(pot, THUMB, tilt, undefined, light);
    return several
      ? { ...picture, ...lit, colours: filaments.map((f) => f?.colour ?? "") }
      : { light: picture.light, ...lit };
  }
  const made = shell(design, step);
  const solid = { ...made, positions: leaned(design, made.positions) };
  if (coloured(design)) {
    const { parts, at } = painted(design);
    const { all, of } = worn(parts, design);
    const filaments = of.map((i) => all[i]);
    const light = litIn(design, filaments);
    const picture = thumb([solid], rim ? 2 * THUMB : THUMB, tilt, at, light);
    const colours = filaments.map((f) => f?.colour ?? "");
    return rim
      ? { light: rimOf(picture.light, THUMB), which: rimOf(picture.which, THUMB), ...lit, colours }
      : { ...picture, ...lit, colours };
  }
  const { light } = thumb([solid], rim ? 2 * THUMB : THUMB, tilt, undefined, litIn(design, []));
  return { light: rim ? rimOf(light, THUMB) : light, ...lit };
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
        letters: lettersNote(q.design.text.what, q.design.text.font),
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
      return Promise.all(
        (q.light ? lamps() : pots()).slice(q.from, q.to).map(({ design }) => pictured(design)),
      );
    case "looks":
      return Promise.all(q.designs.map((design) => pictured(design, q.tilt, q.rim)));
  }
}

serve<Request, Answers>(answer);
