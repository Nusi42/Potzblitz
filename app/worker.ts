// Builds off the page's thread, so the page never stops.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { build, type Built } from "../engine/build.ts";
import { settled, type Design } from "../engine/design.ts";
import { fitTest } from "../engine/fittest.ts";
import { flatOf, type Flat } from "../engine/marks.ts";
import { filamentsIn, fileOf, type Format } from "../engine/files.ts";
import { lamps, pots } from "../engine/lamps.ts";
import { taken, type Taken } from "../engine/takes.ts";
import type { Painted } from "./paint.ts";
import { pictured } from "./pictured.ts";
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
  | { do: "thumbs"; light: boolean; which: number[] }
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
    case "thumbs": {
      const all = q.light ? lamps() : pots();
      return Promise.all(q.which.flatMap((i) => (all[i] ? [pictured(kernel, all[i].design)] : [])));
    }
    case "looks":
      return Promise.all(q.designs.map((design) => pictured(kernel, design, q.tilt, q.rim)));
  }
}

serve<Request, Answers>(answer);
