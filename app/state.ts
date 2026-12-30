// The design that is open, its steps, and what the browser keeps for the next visit.
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign, type Design } from "../engine/design.ts";
import { FORMATS, type Format } from "../engine/files.ts";
import type { Theme } from "../kit/ui/page.ts";
import { History } from "../kit/work/history.ts";
import { VIEWS, type View } from "./arranged.ts";

const WORK = "Potzblitz.design";
const THEME = "Potzblitz.theme";
const FORMAT = "Potzblitz.format";
const VIEW = "Potzblitz.view";

/** What a first visit begins with. */
const FIRST = CATALOGUE.find((s) => s.name === "Soft Serve")?.design ?? toDesign({});

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, text: string): void => {
  try {
    localStorage.setItem(key, text);
  } catch {
    // It holds until the page is closed.
  }
};
const parsed = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? "{}");
  } catch {
    return {};
  }
};

export class State {
  design: Design = read(WORK) === null ? FIRST : toDesign(parsed(read(WORK)));
  private readonly history = new History<Design>({ steps: 100, together: 1000 });
  private readonly changed: () => void;

  constructor(changed: () => void) {
    this.changed = changed;
  }

  set(part: Partial<Design>): void {
    this.open({ ...this.design, ...part }, Object.keys(part).join());
  }
  /** Shows another design; steps with the same tag in quick succession are one. */
  open(design: Design, tag = ""): void {
    this.history.push(this.design, tag);
    this.show(toDesign(design));
  }
  get canUndo(): boolean {
    return this.history.canUndo;
  }
  get canRedo(): boolean {
    return this.history.canRedo;
  }
  undo(): void {
    this.show(this.history.undo(this.design));
  }
  redo(): void {
    this.show(this.history.redo(this.design));
  }
  private show(design: Design | undefined): void {
    if (!design) return;
    this.design = design;
    write(WORK, JSON.stringify(design));
    this.changed();
  }

  get format(): Format {
    return FORMATS.find((f) => f === read(FORMAT)) ?? FORMATS[0];
  }
  set format(format: Format) {
    write(FORMAT, format);
  }
  get view(): View {
    return VIEWS.find((v) => v === read(VIEW)) ?? VIEWS[0];
  }
  set view(view: View) {
    write(VIEW, view);
  }
  get theme(): Theme {
    const theme = read(THEME);
    return theme === "light" || theme === "dark" ? theme : "auto";
  }
  set theme(theme: Theme) {
    write(THEME, theme);
  }
}
