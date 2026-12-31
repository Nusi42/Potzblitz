// Where the user draws a pattern: one tile with a rim of its neighbours, so one sees at once
// how it goes on where it leaves the tile.
import type { Design } from "../engine/design.ts";
import {
  edgesOf,
  FINE,
  MOST_PLACES,
  stroke,
  tileOf,
  TOOLS,
  type Stroke,
} from "../engine/drawing.ts";
import { rgbOf } from "../kit/print/colour.ts";
import { radios, slider } from "../kit/ui/controls.ts";
import { button, follow, h } from "../kit/ui/dom.ts";
import { filamentChoice } from "../kit/ui/filaments.ts";
import { t } from "./lang.ts";
import * as names from "./names.ts";

/** How much of the neighbours is seen on each side, as a part of the tile. */
const RIM = 0.22;
/** The longer side of the picture, in pixels. */
const SIDE = 560;
/** The least way between two places of a stroke, in thousandths of the tile. */
const NEAR = 8;
/** What the tile for "My own" shows before there is a drawing. */
export const EXAMPLE: readonly Stroke[] = [
  { tool: "brush", size: 55, ink: 0, at: [100, 350, 300, 700, 500, 300, 700, 700, 900, 350] },
];

export function drawingEditor(o: { get: () => Design; put: (part: Partial<Design>) => void }) {
  let tool: Stroke["tool"] = "brush";
  let size = 50;
  let ink = 0;
  /** The one being drawn. */
  let now: Stroke | undefined;

  const canvas = h("canvas", {
    class: "drawing",
    role: "img",
    "aria-label": t("Your pattern: draw on it with the mouse, a finger or a pen"),
  });
  const hint = h(
    "p",
    { class: "hint" },
    t("Draw here. What leaves the tile comes in again on its other side."),
  );
  const tile = document.createElement("canvas");
  tile.width = tile.height = FINE;

  const tools = radios(
    "drawing-tool",
    TOOLS.map((value) => ({
      value,
      label: names.TOOL[value],
      inside: h("span", {}, names.TOOL[value]),
    })),
    (value) => {
      tool = value;
      show();
    },
  );
  const width = slider({ label: t("Width of the brush"), min: 10, max: 250, step: 5 }, (v) => {
    size = v;
  });
  width.element.removeAttribute("tabindex");
  /** The filament of a stroke in the list of the user's. */
  const listed = (n: number) => {
    const { filaments, wears } = o.get();
    return (Math.max(0, wears.pattern) + n) % filaments.length;
  };
  const inks = filamentChoice({
    id: "drawing-ink",
    label: t("Filament of the brush"),
    t,
    all: () => o.get().filaments,
    none: undefined,
    get: () => listed(ink),
    put: (i) => {
      const { filaments, wears } = o.get();
      // The first colour that is chosen makes it a pattern of its own filament.
      if (wears.pattern < 0) {
        ink = 0;
        o.put({ wears: { ...wears, pattern: i } });
      } else ink = (i - wears.pattern + filaments.length) % filaments.length;
      show();
    },
    narrow: false,
  });
  const clear = button(t("Clear"), () => {
    o.put({ drawing: [] });
  });

  /** The tile as it is, with the stroke that is being drawn. */
  const paint = () => {
    const d = o.get();
    const edges = edgesOf(d);
    const high = edges.ratio * (1 + 2 * RIM);
    const wide = 1 + 2 * RIM;
    const scale = SIDE / Math.max(wide, high);
    canvas.width = Math.round(wide * scale);
    canvas.height = Math.round(high * scale);
    const context = canvas.getContext("2d");
    const on = tile.getContext("2d");
    if (!context || !on) return;
    let inked = tileOf(d.drawing, edges);
    if (now) {
      inked = new Map([...inked].map(([k, map]) => [k, map.slice()]));
      stroke(inked, now, d.drawing.length, edges);
    }
    const ground = d.filaments[d.wears.pot]?.colour ?? "#888888";
    const own = d.wears.pattern >= 0 && d.filaments.length > 1 && !d.solid;
    const image = on.createImageData(FINE, FINE);
    for (const [n, map] of inked) {
      const back = rgbOf(ground);
      // Without a filament of its own it is seen as a shade.
      const dark = Math.max(...back) < 110;
      const rgb = own
        ? rgbOf(d.filaments[listed(n)]?.colour ?? ground)
        : back.map((v) => (dark ? v + 90 : v * 0.55));
      for (let j = 0; j < FINE; j++)
        for (let i = 0; i < FINE; i++) {
          const much = map[(FINE - 1 - j) * FINE + i] ?? 0;
          const p = 4 * (j * FINE + i);
          if (much * 255 <= (image.data[p + 3] ?? 0)) continue;
          for (let k = 0; k < 3; k++) image.data[p + k] = rgb[k] ?? 0;
          image.data[p + 3] = Math.round(255 * much);
        }
    }
    on.putImageData(image, 0, 0);
    context.fillStyle = ground;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const [w, tall] = [scale, scale * edges.ratio];
    for (let row = -1; row <= 1; row++)
      for (let column = -2; column <= 2; column++) {
        const middle = row === 0 && column === 0;
        const there = middle || ((edges.across || column === 0) && (edges.up || row === 0));
        if (!there) continue;
        // Going up, each row is moved on.
        const x = RIM * w + (column + (d.repeat === "all" ? row * d.shift : 0)) * w;
        const y = RIM * tall - row * tall;
        context.globalAlpha = middle ? 1 : 0.4;
        context.drawImage(tile, x, y, w, tall);
      }
    context.globalAlpha = 1;
    context.lineWidth = 2;
    context.setLineDash([8, 6]);
    context.strokeStyle = Math.max(...rgbOf(ground)) < 110 ? "#ffffff90" : "#00000080";
    context.strokeRect(RIM * w, RIM * tall, w, tall);
  };

  const place = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    const at = (v: number) => Math.round(1000 * (v * (1 + 2 * RIM) - RIM));
    return [at((e.clientX - box.left) / box.width), at(1 - (e.clientY - box.top) / box.height)];
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const used = o.get().drawing.reduce((n, s) => n + s.at.length, 0);
    const at = place(e);
    now = { tool, size, ink, at };
    paint();
    // It does the same for whatever takes a pointer.
    follow(
      canvas as unknown as SVGElement,
      e,
      (m) => {
        const [x, y] = place(m);
        const [x0 = 0, y0 = 0] = at.slice(-2);
        const least = tool === "spray" ? 3 * NEAR : NEAR;
        if (Math.hypot(x - x0, y - y0) < least || used + at.length + 2 > MOST_PLACES) return;
        at.push(x, y);
        paint();
      },
      (letGo) => {
        const done = now;
        now = undefined;
        if (letGo && done) o.put({ drawing: [...o.get().drawing, done] });
        else paint();
      },
    );
  });

  const element = h(
    "div",
    { class: "drawn" },
    h(
      "div",
      { class: "segments words", role: "radiogroup", "aria-label": t("Tool") },
      ...tools.map((a) => a.element),
    ),
    h("label", { class: "brush" }, h("span", {}, t("Width of the brush")), width.element),
    inks.element,
    canvas,
    hint,
    clear,
  );
  function show() {
    const d = o.get();
    for (const a of tools) a.input.checked = a.value === tool;
    width.show(size);
    if (ink >= d.filaments.length) ink = 0;
    inks.sync();
    inks.element.hidden = d.filaments.length < 2 || d.solid || tool === "eraser";
    clear.disabled = d.drawing.length === 0;
    if (d.texture === "drawn") paint();
  }
  return { element, show };
}
