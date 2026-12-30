// Builds off the page's thread, so the page never stops.
import type { Design } from "../engine/design.ts";
import { build, type Solid } from "../engine/build.ts";

export type Request = { do: "build"; design: Design };
export interface Answers {
  build: Solid;
}

addEventListener("message", (e: MessageEvent<Request>) => {
  try {
    postMessage({ ok: build(e.data.design) });
  } catch (error) {
    postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
});
