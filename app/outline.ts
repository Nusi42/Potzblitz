// The outline as a drawing: a handle at each height, pulled sideways or moved with the
// arrow keys.
import { KNOTS, NARROWEST, type Design } from "../engine/design.ts";
import { outlineAt } from "../engine/surface.ts";
import { follow, h, placeIn, redraw, svg } from "../kit/ui/dom.ts";
import { t } from "./lang.ts";

const [WIDE, HIGH, EDGE] = [240, 170, 10];

export function outlineEditor(o: {
  label: string;
  get: () => Design;
  /** Changes under the same tag that follow each other at once are one step to undo; "" is one of its own. */
  put: (outline: number[], tag: string) => void;
}) {
  const box = h("div", { class: "outline drawn" });
  const element = h(
    "div",
    {},
    box,
    h("p", { class: "hint" }, t("Pull a dot to change the outline.")),
  );
  const half = WIDE / 2 - EDGE;
  const y = (v: number) => HIGH - EDGE - v * (HIGH - 2 * EDGE);
  const set = (i: number, r: number, tag: string) => {
    const outline = [...o.get().outline];
    outline[i] = Math.min(1, Math.max(NARROWEST, Number(r.toFixed(3))));
    o.put(outline, tag);
  };
  /** The corners of the body, seen from the front. */
  const around = (design: Design) => {
    const side = Array.from({ length: 65 }, (_, i) => {
      const v = i / 64;
      return [half * outlineAt(design, v), y(v)] as const;
    });
    return [
      ...side.map(([r, z]) => `${WIDE / 2 + r},${z}`),
      ...side.reverse().map(([r, z]) => `${WIDE / 2 - r},${z}`),
    ].join(" ");
  };
  let held = false;
  const show = () => {
    // A pot that is built meanwhile does not take what is being pulled out of the hand.
    if (held) return;
    const design = o.get();
    const root = svg("svg", {
      viewBox: `0 0 ${WIDE} ${HIGH}`,
      role: "group",
      "aria-label": o.label,
    });
    const body = svg("polygon", { points: around(design) });
    root.append(body);
    const knots: SVGElement[] = [];
    for (let i = 0; i < KNOTS; i++) {
      const r = design.outline[i] ?? 1;
      const handle = svg("circle", {
        cx: WIDE / 2 + half * r,
        cy: y(i / (KNOTS - 1)),
        r: 6,
        tabindex: 0,
        role: "slider",
        "aria-label": `${o.label} ${i + 1}`,
        "aria-valuemin": Math.round(100 * NARROWEST),
        "aria-valuemax": 100,
        "aria-valuenow": Math.round(100 * r),
      });
      handle.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (way === undefined) return;
        e.preventDefault();
        set(i, r + way * 0.02, `outline.${i}`);
      });
      root.append(handle);
      knots.push(handle);
    }
    // A finger is wider than the room between two of them: wherever it goes down, it has the
    // nearest one, which goes as far as the finger does.
    root.addEventListener("pointerdown", (e) => {
      const from = placeIn(root, e);
      if (!from || e.button !== 0 || held) return;
      e.preventDefault();
      const up = (HIGH - EDGE - from.y) / (HIGH - 2 * EDGE);
      const i = Math.min(KNOTS - 1, Math.max(0, Math.round(up * (KNOTS - 1))));
      const handle = knots[i];
      if (!handle) return;
      const r = design.outline[i] ?? 1;
      const side = from.x < WIDE / 2 ? -1 : 1;
      let now = r;
      held = true;
      handle.classList.add("held");
      // The outline follows while it is held, the pot when it is let go.
      follow(
        handle,
        e,
        (m) => {
          const at = placeIn(root, m);
          if (!at) return;
          now = Math.min(1, Math.max(NARROWEST, r + (side * (at.x - from.x)) / half));
          handle.setAttribute("cx", String(WIDE / 2 + half * now));
          const draft = design.outline.map((old, k) => (k === i ? now : old));
          body.setAttribute("points", around({ ...design, outline: draft }));
        },
        (letGo) => {
          held = false;
          if (letGo && now !== r) set(i, now, "");
          show();
        },
      );
    });
    redraw(box, root);
  };
  return { element, show };
}
