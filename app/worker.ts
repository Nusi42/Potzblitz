// Builds off the page's thread, so the page never stops.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { build, type Built } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import type { Design } from "../engine/design.ts";
import { fileOf, type Format } from "../engine/files.ts";
import { shell } from "../engine/shell.ts";
import { thumb, THUMB } from "../engine/thumb.ts";
import { loadKernel } from "../kit/print/kernel.ts";
import { pixelsOf } from "../kit/ui/pictures.ts";
import { messageOf } from "../kit/work/message.ts";
import type { ZipEntry } from "../kit/print/zip.ts";

export type Request =
  | { do: "build"; design: Design }
  | { do: "save"; design: Design; name: string; format: Format; bedWidth: number }
  | { do: "thumbs"; from: number; to: number };
export interface Answers {
  build: Built;
  save: ZipEntry;
  thumbs: Uint8Array[];
}

const kernel = async () => loadKernel(new Uint8Array(await (await fetch(wasmUrl)).arrayBuffer()));
/** The size of the triangles: as fine as a nozzle needs, but no more than a slicer can take. */
const fine = (d: Design) => Math.max(0.6, Math.max(d.diameter, d.height) / 260);
const coarse = (d: Design) => Math.max(1, Math.max(d.diameter, d.height) / 120);

const make = async (d: Design, step: number) =>
  build(await kernel(), d, step, d.picture.what ? await pixelsOf(d.picture.what) : undefined);

async function answer(q: Request): Promise<Answers[Request["do"]]> {
  switch (q.do) {
    case "build":
      return make(q.design, coarse(q.design));
    case "save": {
      const { parts } = await make(q.design, fine(q.design));
      return fileOf(q.format, q.name, parts, q.bedWidth);
    }
    case "thumbs":
      return Promise.all(
        CATALOGUE.slice(q.from, q.to).map(async ({ design }) => {
          const step = Math.max(design.diameter, design.height) / 70;
          // Openings are cut, which takes the kernel.
          const [pot] = design.open === "none" ? [] : build(await kernel(), design, step).parts;
          return thumb(pot ?? shell(design, step), THUMB);
        }),
      );
  }
}

addEventListener("message", (e: MessageEvent<Request>) => {
  answer(e.data).then(
    (ok) => {
      postMessage({ ok });
    },
    (error: unknown) => {
      postMessage({ error: messageOf(error) });
    },
  );
});
