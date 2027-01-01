// Choices as pictures of the pot as it is now, each with one of the values: one sees what a
// choice does before making it.
import { WEARS } from "../engine/filaments.ts";
import { NO_PICTURE, NO_TEXT } from "../engine/marks.ts";
import type { Design } from "../engine/design.ts";
import { THUMB } from "../engine/thumb.ts";
import { button, h } from "../kit/ui/dom.ts";
import { oneStop } from "../kit/ui/onestop.ts";
import type { RowOptions, Rows } from "../kit/ui/rows.ts";
import { Superseded } from "../kit/work/desk.ts";
import { options, type Names } from "./names.ts";
import { EXAMPLE } from "./drawn.ts";
import { paint, type Painted } from "./paint.ts";

export type Pictured = "section" | "rim" | "texture" | "open";
/** From how high it is looked at, in radians: a section is seen from above. */
const TILT: Record<Pictured, number> = { section: 1.1, rim: 0.6, texture: 0.35, open: 0.35 };
/** How many are drawn before the page shows them. */
const SOME = 6;

/** The pot alone and closed: what goes into it or on it is not chosen here. */
const alone = (d: Design): Design => ({
  ...d,
  drawing: d.drawing.length > 0 ? d.drawing : EXAMPLE,
  ...{ style: "", name: "", picture: NO_PICTURE, text: NO_TEXT },
  ...{ water: "none", use: "stand", legs: "none", bands: 0, around: 0, form: "top" },
});
/** One that is painted in the colour of the pot afterwards. */
const plainly = (d: Design): Design => ({
  ...alone(d),
  stripes: "none",
  ...{ filaments: [], wears: WEARS },
});
/** With its filaments, but without the openings: they would have to be cut for each picture. */
const inColour = (d: Design): Design => ({ ...alone(d), open: "none", solid: false });

/** A button with a picture of what it makes of the pot. */
export interface Ready {
  label: string;
  of: (d: Design) => Design;
  /** Why it does nothing now, "" if it does. */
  why: () => string;
  press: () => void;
}
interface Tile {
  canvas: HTMLCanvasElement;
  of: (d: Design) => Design;
  light?: Painted;
}
interface TileSet {
  row: HTMLElement;
  tiles: Tile[];
  /** The pot of now without what is chosen here. */
  from: () => Design;
  how: { tilt: number; rim: boolean };
  /** What its pictures show, or will. */
  drawn: string;
}

export class Tiles {
  private readonly sets: TileSet[] = [];
  private readonly o: {
    rows: Rows;
    now: () => Design;
    put: (part: Partial<Design>) => void;
    /** Draws them; a newer question takes the place of one that waits. */
    draw: (designs: Design[], how: { tilt: number; rim: boolean }) => Promise<Painted[]>;
  };
  private running = false;

  constructor(o: Tiles["o"]) {
    this.o = o;
  }

  row<K extends Pictured>(
    key: K,
    label: string,
    names: Names<Design[K]>,
    o: RowOptions = {},
    /** Why one of them cannot be chosen now. */
    why: (value: Design[K]) => string | undefined = () => undefined,
  ): HTMLElement {
    const tiles = options<Design[K]>(names).map(([value, name]) => {
      const canvas = h("canvas", { width: THUMB, height: THUMB });
      return {
        value,
        canvas,
        label: name,
        why: () => why(value),
        inside: h("span", {}, canvas, h("span", {}, name)),
      };
    });
    const row = this.o.rows.choice<Design[K]>(
      label,
      tiles,
      () => this.o.now()[key],
      (value) => {
        this.o.put({ [key]: value });
      },
      o,
    );
    row.classList.add("wide", "tiles");
    this.sets.push({
      row,
      tiles: tiles.map(({ canvas, value }) => ({ canvas, of: (d) => ({ ...d, [key]: value }) })),
      // What it is now makes no other pictures.
      from: () => ({ ...plainly(this.o.now()), [key]: "" }),
      how: { tilt: TILT[key], rim: key === "rim" },
      drawn: "",
    });
    return row;
  }

  /** Buttons that change several things at once, each with what comes out of it. */
  buttons(all: readonly Ready[]): HTMLElement {
    const made = all.map(({ label, press, of, why }) => {
      const canvas = h("canvas", { width: THUMB, height: THUMB });
      const element = button(label, press);
      element.replaceChildren(canvas, h("span", {}, label));
      return { element, canvas, of, why };
    });
    const row = h("div", { class: "mixes" }, ...made.map((m) => m.element));
    oneStop(row, "button");
    this.sets.push({
      row,
      tiles: made.map(({ canvas, of }) => ({ canvas, of })),
      from: () => inColour(this.o.now()),
      how: { tilt: 0.45, rim: false },
      drawn: "",
    });
    return this.o.rows.follows(row, () => {
      for (const { element, why } of made) {
        const reason = why();
        element.disabled = reason !== "";
        element.title = reason;
      }
    });
  }

  repaint(): void {
    for (const { tiles } of this.sets) for (const t of tiles) paint(t.canvas, t.light);
  }

  /** Draws those anew that are in an open group and show another pot than the one of now. */
  async refresh(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const shows = (set: TileSet) => JSON.stringify(set.from());
        const set = this.sets.find((s) => s.row.checkVisibility() && s.drawn !== shows(s));
        if (!set) return;
        const { tiles } = set;
        const now = set.from();
        const wanted = shows(set);
        for (let from = 0; from < tiles.length; from += SOME) {
          const some = tiles.slice(from, from + SOME);
          const drawn = await this.o.draw(
            some.map(({ of }) => of(now)),
            set.how,
          );
          some.forEach((tile, i) => {
            const light = drawn[i];
            if (!light) return;
            tile.light = light;
            paint(tile.canvas, light);
          });
          // The pot was changed meanwhile: begin anew with that one.
          if (shows(set) !== wanted) break;
          if (from + SOME >= tiles.length) set.drawn = wanted;
        }
      }
    } catch (e) {
      if (!(e instanceof Superseded)) throw e;
    } finally {
      this.running = false;
    }
  }
}
