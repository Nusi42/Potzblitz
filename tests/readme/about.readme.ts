// The picture in the about box: pots in several filaments, built by the engine and shown by
// the page's own 3D view.
import { test } from "@playwright/test";
import { arranged, forView } from "../../app/arranged.ts";
import { build } from "../../engine/build.ts";
import { OUTLINES } from "../../engine/catalogue.ts";
import { toDesign } from "../../engine/design.ts";
import { freshKernel } from "../../engine/testing.ts";
import { mixed, type Mix } from "../../engine/zones.ts";
import { recordAbout, type Posed } from "../../kit/readme/about.ts";
import { moved, type Ready } from "../../kit/view/ready.ts";
import { shift } from "../../kit/view/space.ts";

const CREAM = "#f4efe6";
const POTS: [x: number, y: number, colours: [string, string], mix: Mix | "", design: object][] = [
  [0, 0, ["#c4694a", CREAM], "pattern", { outline: OUTLINES.tub, texture: "knit", depth: 5 }],
  [-150, 40, ["#2f6f73", CREAM], "glaze", { outline: OUTLINES.tulip, height: 150 }],
  [140, 50, ["#e0a83c", "#26324a"], "spiral", { outline: OUTLINES.moon, height: 170 }],
  [-88, -92, ["#8fae7a", CREAM], "", { outline: OUTLINES.ball, texture: "scales", height: 62 }],
  [92, -88, ["#f4efe6", "#a8485a"], "waves", { outline: OUTLINES.bowl, height: 55 }],
];

test("about", async ({ page }) => {
  const solids: Posed[] = [];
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
      const there = moved<Ready>(solid, shift(x, y, 0));
      const { colour } = solid;
      if (typeof colour !== "string") throw new Error("the pots here have one colour each part");
      solids.push({ ...there, colour, edges: new Float32Array() });
    }
  }
  await recordAbout(page, solids, { zoom: 1.75 });
});
