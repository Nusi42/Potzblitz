// The wall of the pot laid flat, with the picture and the text on it: each is dragged to its
// place there and pulled to its size. The numbers below it do the same.
import type { Design } from "../engine/design.ts";
import { MARK_LIMITS, placed, type Flat, type Mark } from "../engine/marks.ts";
import { surface } from "../engine/surface.ts";
import { rgbOf } from "../kit/print/colour.ts";
import { handles } from "../kit/ui/chosen.ts";
import { follow, h, svg } from "../kit/ui/dom.ts";
import { t } from "./lang.ts";

type Which = "picture" | "text";
type Place = Pick<Mark, "around" | "up" | "size">;

/** The drawing is no higher than this, in pixels. */
const HIGHEST = 260;
/** So near to the front, the back or a side, in degrees, it goes there. */
const NEAR = 4;
/** What takes a finger is at least so wide and high, in pixels. */
const FINGER = 40;

const clamp = (v: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, v));

export function flatWall(
  which: Which,
  o: {
    get: () => Design;
    flat: () => Partial<Record<Which, Flat>>;
    /** The colour of one in a filament of its own. */
    colour: (which: Which) => string | undefined;
    put: (part: Partial<Place>) => void;
  },
) {
  const strip = h("div", { class: "strip" });
  const pulls = handles((_, e, handle) => {
    resize(e, handle);
  });
  const wall = h("div", { class: "wall" }, strip, pulls.element);
  const element = h(
    "div",
    { class: "flat" },
    wall,
    h("p", { class: "hint" }, t("The wall, laid flat. Drag to move, pull a handle to resize.")),
  );
  let held = false;
  /** Puts everything where it is with this place, while it is pulled and after. */
  let lay: (draft?: Place) => void = () => undefined;

  const shown = () => o.get()[which];
  /** Where it really is: the number may ask for more than there is room for. */
  const really = (place?: Place) => {
    const flat = o.flat()[which];
    return flat && placed(o.get(), { ...shown(), ...place }, flat.size);
  };
  const start = (): Place | undefined => {
    const now = really();
    return now && { around: shown().around, up: now.z / o.get().height, size: 2 * now.half };
  };
  const pull = (
    e: PointerEvent,
    by: HTMLElement,
    draft: (m: PointerEvent) => Partial<Place>,
    from: Place,
  ) => {
    let part: Partial<Place> = {};
    held = true;
    follow(
      by,
      e,
      (m) => {
        part = draft(m);
        lay({ ...from, ...part });
      },
      (letGo) => {
        held = false;
        if (letGo && Object.keys(part).length > 0) o.put(part);
        show();
      },
    );
  };
  const move = (e: PointerEvent, grip: HTMLElement) => {
    const from = start();
    if (e.button !== 0 || !from) return;
    e.preventDefault();
    const { width, height } = strip.getBoundingClientRect();
    pull(
      e,
      grip,
      (m) => {
        const [x, y] = [m.clientX - e.clientX, m.clientY - e.clientY];
        // A tap, or a hand that is not still, moves nothing.
        if (Math.hypot(x, y) < 3) return {};
        const turned = from.around + (360 * x) / width;
        const quarter = 90 * Math.round(turned / 90);
        const to = Math.abs(turned - quarter) < NEAR ? quarter : Math.round(turned);
        const up = Math.round(100 * (from.up - y / height)) / 100;
        return {
          around: ((((to + 180) % 360) + 360) % 360) - 180,
          up: clamp(up, MARK_LIMITS.up),
        };
      },
      from,
    );
  };
  const resize = (e: PointerEvent, handle: HTMLElement) => {
    const from = start();
    const now = really();
    if (!from || !now) return;
    const box = strip.getBoundingClientRect();
    const middle = [
      box.left + box.width * (from.around / 360 + 0.5),
      box.top + box.height * (1 - from.up),
    ] as const;
    // How far out it is, towards where it was taken.
    const [x, y] = [e.clientX - middle[0], e.clientY - middle[1]];
    const far = x * x + y * y;
    if (far === 0) return;
    pull(
      e,
      handle,
      (m) => {
        const out = ((m.clientX - middle[0]) * x + (m.clientY - middle[1]) * y) / far;
        const size = Math.round(clamp(from.size * out, MARK_LIMITS.size));
        const most = 2 * (really({ ...from, size })?.half ?? size);
        return { size: Math.max(MARK_LIMITS.size[0], Math.min(size, Math.floor(most))) };
      },
      from,
    );
  };

  function show(): void {
    if (held) return;
    const d = o.get();
    const flats = o.flat();
    element.hidden = shown().what.trim() === "" || !flats[which];
    if (element.hidden) return;
    const s = surface(d);
    const wide = 2 * Math.PI * Math.max(...[0.1, 0.3, 0.5, 0.7, 0.9].map((v) => s.base(0, v)));
    const high = d.height;
    const ground = d.filaments[d.wears.pot]?.colour ?? "#888888";
    const back = rgbOf(ground);
    const dark = Math.max(...back) < 110;
    const shade = `rgb(${back.map((v) => Math.round(dark ? v + 90 : v * 0.55)).join(" ")})`;
    const root = svg("svg", {
      viewBox: `0 0 ${wide} ${high}`,
      preserveAspectRatio: "none",
      "aria-hidden": "true",
    });
    for (const at of [0.25, 0.5, 0.75])
      root.append(
        svg("line", {
          x1: wide * at,
          x2: wide * at,
          y1: 0,
          y2: high,
          stroke: dark ? "#fff" : "#000",
          class: at === 0.5 ? "front" : "side",
        }),
      );
    const grips: HTMLElement[] = [];
    const layers = (["picture", "text"] as const).flatMap((name) => {
      const flat = flats[name];
      const { times, what } = d[name];
      if (!flat || what.trim() === "") return [];
      const own = name === which;
      const colour = o.colour(name) ?? shade;
      const id = `flat-${which}-${name}`;
      const drawn = svg("g", { id });
      for (const { path, colour: its } of flat.shapes)
        drawn.append(svg("path", { d: path, fill: its ?? colour, "fill-rule": "evenodd" }));
      const defs = svg("defs", {});
      defs.append(drawn);
      const all = svg("g", own ? {} : { class: "other" });
      root.append(defs, all);
      // What leaves the drawing on one side comes in again on the other.
      const copies = Array.from({ length: times }, (_, i) =>
        [-1, 0, 1].map((turn) => {
          const use = svg("use", { href: `#${id}` });
          all.append(use);
          let grip: HTMLElement | undefined;
          if (own) {
            grip = h("div", { class: "grip" });
            const it = grip;
            grip.addEventListener("pointerdown", (e) => {
              move(e, it);
            });
            grips.push(grip);
          }
          return { use, grip, at: i / times + turn };
        }),
      ).flat();
      return [{ name, own, flat, copies }];
    });
    strip.style.background = ground;
    wall.style.aspectRatio = `${wide} / ${high}`;
    wall.style.maxWidth = `${(HIGHEST * wide) / high}px`;
    strip.replaceChildren(root, h("span", { class: "says" }, t("Front")), ...grips);
    strip.style.color = dark ? "#fff" : "#000";

    lay = (draft) => {
      const [across, down] = [strip.clientWidth, strip.clientHeight];
      for (const { name, own, flat, copies } of layers) {
        const m = { ...d[name], ...(own ? draft : {}) };
        const at = placed(d, m, flat.size);
        const [w, tall] = [2 * at.wide, (2 * at.half) / high];
        const top = 1 - (at.z + at.half) / high;
        for (const { use, grip, at: moved } of copies) {
          const left = m.around / 360 + 0.5 - at.wide + moved;
          const seen = left < 1 && left + w > 0;
          use.setAttribute("visibility", seen ? "visible" : "hidden");
          use.setAttribute(
            "transform",
            `translate(${left * wide} ${top * high}) scale(${(w * wide) / flat.size[0]} ${(tall * high) / flat.size[1]})`,
          );
          if (!grip) continue;
          grip.hidden = !seen;
          // Small ones are easier to take with room around them.
          const [gw, gh] = [Math.max(FINGER, w * across), Math.max(FINGER, tall * down)];
          grip.style.width = `${gw}px`;
          grip.style.height = `${gh}px`;
          grip.style.left = `${(left + w / 2) * across - gw / 2}px`;
          grip.style.top = `${(top + tall / 2) * down - gh / 2}px`;
        }
        if (own)
          pulls.place(
            across === 0
              ? undefined
              : {
                  x: (m.around / 360 + 0.5 - at.wide) * across,
                  y: top * down,
                  width: w * across,
                  height: tall * down,
                },
            { width: across, height: down },
          );
      }
    };
    lay();
  }
  // It has no size while its group is folded.
  new ResizeObserver(() => {
    if (!held) lay();
  }).observe(strip);
  return { element, show };
}
