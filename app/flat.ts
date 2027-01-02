// The wall of the pot laid flat, with the picture and the text on it: each is dragged to its
// place there and pulled to its size. The numbers below it do the same.
import type { Design } from "../engine/design.ts";
import { MARK_LIMITS, placed, type Flat, type Mark } from "../engine/marks.ts";
import { surface } from "../engine/surface.ts";
import { halfTurn } from "../kit/print/outline.ts";
import { handles } from "../kit/ui/chosen.ts";
import { follow, h, svg } from "../kit/ui/dom.ts";
import { t } from "./lang.ts";
import { shadeOn } from "./paint.ts";

type Which = "picture" | "text";
type Place = Pick<Mark, "around" | "up" | "size">;

/**
 * How high the drawing is, in pixels. Of a low pot only a part of the way around is shown for
 * that, and it moves along.
 */
const LOWEST = 120;
const HIGHEST = 260;
/** So near to its end, in pixels, what is dragged takes the wall along, by so much each time. */
const END = 28;
const ALONG = 0.004;
/** So near to the front, the back or a side, in degrees, it goes there. */
const NEAR = 4;
/** From -0.5 up to 0.5, going around. */
const wrapped = (a: number) => a - Math.floor(a + 0.5);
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
  /** What is seen: the middle of it and how much, as parts of the way around. */
  let middle = 0;
  let part = 1;
  /** Where something on the wall is seen, as a part of the drawing's width. */
  const across = (a: number) => wrapped(a - middle) / part + 0.5;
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
    let now: Partial<Place> = {};
    let last = e;
    held = true;
    const go = () => {
      now = draft(last);
      lay({ ...from, ...now });
    };
    // At an end the wall goes along for as long as it is held there.
    const box = strip.getBoundingClientRect();
    const along = setInterval(() => {
      if (part === 1 || by.classList.contains("handle")) return;
      const way = last.clientX < box.left + END ? -1 : last.clientX > box.right - END ? 1 : 0;
      if (way === 0 || Math.abs(last.clientX - e.clientX) < 3) return;
      middle = wrapped(middle + way * ALONG);
      go();
    }, 16);
    follow(
      by,
      e,
      (m) => {
        last = m;
        go();
      },
      (letGo) => {
        clearInterval(along);
        held = false;
        if (letGo && Object.keys(now).length > 0) o.put(now);
        show();
      },
    );
  };
  /** Pushes the wall itself, where only a part of it is seen. */
  strip.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || part === 1 || held) return;
    e.preventDefault();
    const from = middle;
    const { width } = strip.getBoundingClientRect();
    held = true;
    const done = () => {
      held = false;
      show();
    };
    follow(
      strip,
      e,
      (m) => {
        middle = wrapped(from - ((m.clientX - e.clientX) / width) * part);
        lay();
      },
      done,
    );
  });
  const move = (e: PointerEvent, grip: HTMLElement) => {
    const from = start();
    if (e.button !== 0 || !from || held) return;
    e.preventDefault();
    e.stopPropagation();
    const { width, height } = strip.getBoundingClientRect();
    const seen = middle;
    pull(
      e,
      grip,
      (m) => {
        const [x, y] = [m.clientX - e.clientX, m.clientY - e.clientY];
        // A tap, or a hand that is not still, moves nothing.
        if (Math.hypot(x, y) < 3) return {};
        const turned = from.around + 360 * ((part * x) / width + wrapped(middle - seen));
        const quarter = 90 * Math.round(turned / 90);
        const to = Math.abs(turned - quarter) < NEAR ? quarter : Math.round(turned);
        const up = Math.round(100 * (from.up - y / height)) / 100;
        return {
          around: halfTurn(to),
          up: clamp(up, MARK_LIMITS.up),
        };
      },
      from,
    );
  };
  const resize = (e: PointerEvent, handle: HTMLElement) => {
    const from = start();
    const now = really();
    if (!from || !now || held) return;
    const box = strip.getBoundingClientRect();
    const at = [
      box.left + box.width * across(from.around / 360),
      box.top + box.height * (1 - from.up),
    ] as const;
    // How far out it is, towards where it was taken.
    const [x, y] = [e.clientX - at[0], e.clientY - at[1]];
    const far = x * x + y * y;
    if (far === 0) return;
    pull(
      e,
      handle,
      (m) => {
        const out = ((m.clientX - at[0]) * x + (m.clientY - at[1]) * y) / far;
        const size = Math.round(clamp(from.size * out, MARK_LIMITS.size));
        const most = 2 * (really({ ...from, size })?.half ?? size);
        return { size: Math.max(MARK_LIMITS.size[0], Math.min(size, Math.floor(most))) };
      },
      from,
    );
  };

  /** What the wall was moved to last, where, and how much of it was seen. */
  let revealed = "";
  /** Moves the wall just so far that all of a mark that went elsewhere is seen. */
  const reveal = () => {
    const at = really();
    const { around, what } = shown();
    const now = `${around} ${part.toFixed(3)} ${at?.wide.toFixed(3)} ${what}`;
    if (!at || now === revealed) return;
    revealed = now;
    const off = wrapped(around / 360 - middle);
    const free = Math.max(0, part / 2 - at.wide);
    if (Math.abs(off) > free) middle = wrapped(middle + off - Math.sign(off) * free);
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
    const { shade: rgb, dark } = shadeOn(ground);
    const shade = `rgb(${rgb.map((v) => Math.round(v)).join(" ")})`;
    const root = svg("svg", { preserveAspectRatio: "none", "aria-hidden": "true" });
    const lines = [0, 0.25, 0.5, 0.75].map((at) => {
      const line = svg("line", {
        y1: 0,
        y2: high,
        stroke: dark ? "#fff" : "#000",
        class: at === 0 ? "front" : "side",
      });
      root.append(line);
      const says = h(
        "span",
        { class: "says" },
        at === 0 ? t("Front") : `${360 * wrapped(at)}°`.replace("-", "\u2212"),
      );
      return { at, line, says };
    });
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
          return { use, grip, at: i / times, turn };
        }),
      ).flat();
      return [{ name, own, flat, copies }];
    });
    strip.style.background = ground;
    wall.style.maxWidth = `${(HIGHEST * wide) / high}px`;
    strip.replaceChildren(root, ...lines.map((l) => l.says), ...grips);
    strip.style.color = dark ? "#fff" : "#000";

    lay = (draft) => {
      // Its height follows from its width, or else less of it is seen.
      const room = wall.clientWidth;
      if (room === 0) return;
      const down = Math.max(LOWEST, (room * high) / wide);
      wall.style.height = `${down}px`;
      part = Math.min(1, (room * high) / (wide * down));
      if (part === 1) {
        middle = 0;
        revealed = "";
      } else if (!held) reveal();
      const shows = wide * part;
      root.setAttribute("viewBox", `0 0 ${shows} ${high}`);
      for (const { at, line, says } of lines) {
        const x = across(at);
        for (const end of ["x1", "x2"]) line.setAttribute(end, String(x * shows));
        // What is cut off by the end says nothing.
        says.hidden = x < 0 || x > 0.9;
        says.style.left = `${100 * x}%`;
      }
      for (const { name, own, flat, copies } of layers) {
        const m = { ...d[name], ...(own ? draft : {}) };
        const at = placed(d, m, flat.size);
        const [w, tall] = [(2 * at.wide) / part, (2 * at.half) / high];
        const top = 1 - (at.z + at.half) / high;
        for (const { use, grip, at: moved, turn } of copies) {
          const left = across(m.around / 360 + moved) + turn / part - w / 2;
          const seen = left < 1 && left + w > 0;
          use.setAttribute("visibility", seen ? "visible" : "hidden");
          use.setAttribute(
            "transform",
            `translate(${left * shows} ${top * high}) scale(${(w * shows) / flat.size[0]} ${(tall * high) / flat.size[1]})`,
          );
          if (!grip) continue;
          grip.hidden = !seen;
          // Small ones are easier to take with room around them.
          const [gw, gh] = [Math.max(FINGER, w * room), Math.max(FINGER, tall * down)];
          grip.style.width = `${gw}px`;
          grip.style.height = `${gh}px`;
          grip.style.left = `${(left + w / 2) * room - gw / 2}px`;
          grip.style.top = `${(top + tall / 2) * down - gh / 2}px`;
        }
        if (!own) continue;
        const x = across(m.around / 360);
        pulls.place(
          // Pushed out of sight it has nothing to pull.
          x + w / 2 < 0 || x - w / 2 > 1
            ? undefined
            : { x: (x - w / 2) * room, y: top * down, width: w * room, height: tall * down },
          { width: room, height: down },
        );
      }
    };
    lay();
  }
  // It has no size while its group is folded.
  new ResizeObserver(() => {
    if (!held) lay();
  }).observe(wall);
  return { element, show };
}
