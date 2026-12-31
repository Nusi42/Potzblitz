// The picture in the about box: pots in several filaments, built by the engine and shown by
// the page's own 3D view.
import { expect, test } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { createServer } from "vite";
import { arranged, forView } from "../../app/arranged.ts";
import { build } from "../../engine/build.ts";
import { OUTLINES } from "../../engine/catalogue.ts";
import { toDesign } from "../../engine/design.ts";
import { freshKernel } from "../../engine/testing.ts";
import { mixed, type Mix } from "../../engine/zones.ts";
import { moved, type Ready } from "../../kit/view/ready.ts";

const CREAM = "#f4efe6";
const POTS: [x: number, y: number, colours: [string, string], mix: Mix | "", design: object][] = [
  [0, 0, ["#c4694a", CREAM], "pattern", { outline: OUTLINES.tub, texture: "knit", depth: 5 }],
  [-150, 40, ["#2f6f73", CREAM], "glaze", { outline: OUTLINES.tulip, height: 150 }],
  [140, 50, ["#e0a83c", "#26324a"], "spiral", { outline: OUTLINES.moon, height: 170 }],
  [-88, -92, ["#8fae7a", CREAM], "", { outline: OUTLINES.ball, texture: "scales", height: 62 }],
  [92, -88, ["#f4efe6", "#a8485a"], "waves", { outline: OUTLINES.bowl, height: 55 }],
];

test("about", async ({ page }) => {
  const solids: object[] = [];
  for (const [x, y, colours, mix, own] of POTS) {
    const small = "height" in own && Number(own.height) < 100;
    const plain = toDesign({
      ...{ diameter: small ? 80 : 125, height: 120, water: "none", count: 20, rows: 11 },
      ...own,
      filaments: colours.map((colour) => ({ name: "", colour })),
    });
    const d = mix ? toDesign({ ...plain, ...mixed(plain, mix) }) : plain;
    const parts = build(await freshKernel(), d, 1).parts.map((part) => forView(part, d));
    const bed = { bedWidth: 256, bedDepth: 256 };
    for (const solid of arranged(parts, "pot", bed, d).solids) {
      const there = moved<Ready>(solid, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 0, 1]);
      // Only plain lists get through to the page.
      solids.push({
        colour: solid.colour,
        positions: [...there.positions],
        triangles: [...there.triangles],
        ups: [...there.ups],
      });
    }
  }
  const server = await createServer({ configFile: false, root: ".", logLevel: "error" });
  await server.listen();
  await page.setViewportSize({ width: 920, height: 560 });
  await page.goto(`${server.resolvedUrls?.local[0] ?? ""}tests/readme/about.html`);
  await page.waitForFunction(() => "showScene" in globalThis);
  const picture = await page.evaluate(async (all) => {
    const { showScene } = globalThis as unknown as { showScene: (p: object[]) => void };
    showScene(
      (all as { positions: number[]; triangles: number[]; ups: number[] }[]).map((p) => ({
        ...p,
        positions: new Float32Array(p.positions),
        triangles: new Uint32Array(p.triangles),
        ups: new Int16Array(p.ups),
        edges: new Float32Array(),
      })),
    );
    // The canvas is read in the frame it is drawn in.
    return new Promise<string>((done) => {
      requestAnimationFrame(() => {
        done(document.querySelector("canvas")?.toDataURL("image/png") ?? "");
      });
    });
  }, solids);
  await server.close();
  const bytes = Buffer.from(picture.split(",")[1] ?? "", "base64");
  expect(bytes.length).toBeGreaterThan(5000);
  writeFileSync("docs/media/about.png", bytes);
  console.log(`docs/media/about.png: ${Math.round(bytes.length / 1024)} KiB`);
});
