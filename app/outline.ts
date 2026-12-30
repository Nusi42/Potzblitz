// The outline as a drawing: a handle at each height, pulled sideways or moved with the
// arrow keys.
import { KNOTS, NARROWEST, type Design } from "../engine/design.ts";
import { outlineAt } from "../engine/surface.ts";
import { follow, h, placeIn, redraw, svg } from "../kit/ui/dom.ts";

const [WIDE, HIGH, EDGE] = [240, 170, 10];

export function outlineEditor(o: {
  label: string;
  get: () => Design;
  put: (outline: number[]) => void;
}) {
  const box = h("div", { class: "outline" });
  const half = WIDE / 2 - EDGE;
  const y = (v: number) => HIGH - EDGE - v * (HIGH - 2 * EDGE);
  const set = (i: number, r: number) => {
    const outline = [...o.get().outline];
    outline[i] = Math.min(1, Math.max(NARROWEST, Number(r.toFixed(3))));
    o.put(outline);
  };
  const show = () => {
    const design = o.get();
    const side = Array.from({ length: 65 }, (_, i) => {
      const v = i / 64;
      return [half * outlineAt(design, v), y(v)] as const;
    });
    const points = [
      ...side.map(([r, z]) => `${WIDE / 2 + r},${z}`),
      ...side.reverse().map(([r, z]) => `${WIDE / 2 - r},${z}`),
    ].join(" ");
    const root = svg("svg", {
      viewBox: `0 0 ${WIDE} ${HIGH}`,
      role: "group",
      "aria-label": o.label,
    });
    root.append(svg("polygon", { points }));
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
      handle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        let now = r;
        // Only the handle moves while it is held; the pot follows when it is let go.
        follow(
          handle,
          e,
          (m) => {
            const at = placeIn(root, m);
            if (!at) return;
            now = Math.min(1, Math.max(NARROWEST, Math.abs(at.x - WIDE / 2) / half));
            handle.setAttribute("cx", String(WIDE / 2 + half * now));
          },
          (letGo) => {
            if (letGo && now !== r) set(i, now);
            else show();
          },
        );
      });
      handle.addEventListener("keydown", (e) => {
        const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (way === undefined) return;
        e.preventDefault();
        set(i, r + way * 0.02);
      });
      root.append(handle);
    }
    redraw(box, root);
  };
  return { element: box, show };
}
