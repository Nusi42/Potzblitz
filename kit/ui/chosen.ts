// Handles to pull the sides of the thing that is chosen in a drawing. They are laid over it, in
// pixels of the page, so they are as large as a finger or a mouse needs whatever its scale is.
import { h } from "./dom.ts";

/** Where something is seen, in pixels from the upper left corner of what the parts lie in. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Which sides a handle pulls: -1 is the left or upper one, 1 the right or lower one, 0 none. */
export type Pulled = readonly [across: -1 | 0 | 1, down: -1 | 0 | 1];

const ALL: readonly Pulled[] = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** In pixels: how large the place is that takes the pointer, as in `view.css`. */
const MOUSE = 20;
const FINGER = 44;
/** A side has a handle of its own where that leaves room to take the thing itself. */
const ROOMY = 56;
/** Smaller than this it has one handle, outside of it. */
const SMALL = 28;

const byFinger = () => matchMedia("(pointer: coarse)").matches;
const middle = (from: number, size: number, side: -1 | 0 | 1) => from + (size * (side + 1)) / 2;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/**
 * Handles on the sides and corners; for a finger, and on small things, a single one just
 * outside the corner that faces the middle of the view, where there is room to pull it to. They are for the pointer only: the program has to offer the same with
 * controls, too. `pull` begins what `follow` in `dom.ts` goes on with.
 */
export function handles(pull: (sides: Pulled, e: PointerEvent, handle: HTMLElement) => void) {
  /** The one that is pulled stays, whichever corner faces the middle by then. */
  let held: Pulled | undefined;
  for (const end of ["pointerup", "pointercancel"])
    addEventListener(end, () => (held = undefined), { capture: true });
  const all = ALL.map((sides) => {
    const [across, down] = sides;
    const way =
      across === 0 ? "ns" : down === 0 ? "ew" : across === down ? "nwse" : ("nesw" as const);
    const handle = h("span", {
      class: "handle",
      "aria-hidden": "true",
      "data-sides": sides.join(),
    });
    handle.style.cursor = `${way}-resize`;
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      // What lies below would take it for its own.
      e.stopPropagation();
      held = sides;
      pull(sides, e, handle);
    });
    return { sides, handle };
  });
  const element = h("div", { class: "handles", hidden: true }, ...all.map((a) => a.handle));
  return {
    element,
    /** Puts them around a box, or away; `within` is how large the view is. */
    place: (box: Box | undefined, within: { width: number; height: number }) => {
      element.hidden = !box;
      if (!box) return;
      const finger = byFinger();
      const single = finger || Math.min(box.width, box.height) < SMALL;
      element.classList.toggle("by-finger", finger);
      const out = single ? (finger ? FINGER : MOUSE) * 0.35 : 0;
      const at = ([across, down]: Pulled) => ({
        x: middle(box.x, box.width, across) + across * out,
        y: middle(box.y, box.height, down) + down * out,
      });
      const half = (finger ? FINGER : MOUSE) / 2;
      const facing = (from: number, size: number, all: number) =>
        from + size / 2 > all / 2 ? -1 : 1;
      const across = facing(box.x, box.width, within.width);
      const down = facing(box.y, box.height, within.height);
      const only = held ?? ALL.find((sides) => sides[0] === across && sides[1] === down);
      for (const { sides, handle } of all) {
        const [across, down] = sides;
        handle.hidden = single
          ? sides !== only
          : (across === 0 && box.width < ROOMY) || (down === 0 && box.height < ROOMY);
        const { x, y } = at(sides);
        // Around what fills the view it would lie outside.
        const seen = (n: number, all: number) => (single ? clamp(n, half, all - half) : n);
        handle.style.left = `${seen(x, within.width)}px`;
        handle.style.top = `${seen(y, within.height)}px`;
      }
    },
  };
}
