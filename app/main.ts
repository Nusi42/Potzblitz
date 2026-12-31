// The page: settings on the left, the solid in 3D, and its file.
import type { PartName } from "../engine/build.ts";
import appIcon from "./public/icon.svg?inline";
import aboutPicture from "../docs/media/about.png?inline";
import { alone, grouped, type Alone } from "../engine/group.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import {
  DEFAULTS,
  FACES,
  LIMITS,
  RESTS,
  toDesign,
  type Design,
  type NumberKey,
  onLegs,
} from "../engine/design.ts";
import {
  AS_POT,
  plain,
  CREAM,
  isUsual,
  MOST_FILAMENTS,
  sameFilaments,
  TERRACOTTA,
  USUAL,
  usualOn,
  WEARS,
  worn,
  type Filament,
  type Wears,
} from "../engine/filaments.ts";
import { cordsBelow } from "../engine/holes.ts";
import { FORMATS, laidOut, onBeds as partsOnBeds, type Format } from "../engine/files.ts";
import { carries, MATERIAL } from "../engine/strength.ts";
import { STEEP, surprise } from "../engine/surprise.ts";
import { flush, straight } from "../engine/surface.ts";
import { faceted } from "../engine/textures.ts";
import { GROOVED_WALL, grooves, trayWater } from "../engine/extras.ts";
import { radios } from "../kit/ui/controls.ts";
import { aboutBox, linkOut } from "../kit/ui/about.ts";
import { CREATOR } from "../kit/ui/creator.ts";
import { brand } from "../kit/ui/brand.ts";
import { exportArea, tooLarge } from "../kit/ui/export.ts";
import { fitTestRow } from "../kit/ui/fittest.ts";
import { button, byId, byTag, h } from "../kit/ui/dom.ts";
import { fileName as asFile, openFile, openJson, saveFile, saveJson } from "../kit/ui/files.ts";
import { iconSet } from "../kit/ui/icons.ts";
import { setDirection } from "../kit/ui/lang.ts";
import * as page from "../kit/ui/page.ts";
import { MARK_LIMITS, depthOf, placed, type Mark, type MarkNumber } from "../engine/marks.ts";
import { FONT_LICENSES } from "../kit/print/font-licenses.ts";
import { FONTS } from "../kit/print/text.ts";
import { keptPicture } from "../kit/ui/pictures.ts";
import { group, Rows, type NumberRow, type RowOptions } from "../kit/ui/rows.ts";
import { changesText, onBeds, priceField, priceOf, takenText } from "../kit/ui/filament.ts";
import { afterRemoval, filamentChoice, filamentList } from "../kit/ui/filaments.ts";
import { Inset } from "../kit/ui/inset.ts";
import { foldable } from "../kit/ui/fold.ts";
import { chosenByUser } from "../kit/print/colour.ts";
import {
  filamentBeds,
  headTools,
  lengthChoice,
  lookButtons,
  printerList,
} from "../kit/ui/tools.ts";
import { estimated, LAYER } from "../engine/takes.ts";
import { filamentChanges } from "../kit/print/estimate.ts";
import { mixed, zoned, ZONES, type Mix, type Zone } from "../engine/zones.ts";
import { SolidsView } from "../kit/view/solids.ts";
import { Desk, Superseded } from "../kit/work/desk.ts";
import { browserStore } from "../kit/work/database.ts";
import { OpenWork } from "../kit/work/open.ts";
import { keep, kept } from "../kit/work/store.ts";
import { messageOf } from "../kit/work/message.ts";
import { BED_LIMITS, UserBed } from "../kit/work/bed.ts";
import { arranged, VIEWS, type View } from "./arranged.ts";
import { designFile } from "./design-file.ts";
import { drawingEditor } from "./drawn.ts";
import { Figures, type FigureKey } from "./figures.ts";
import { gallery } from "./gallery.ts";
import { changeLanguage, language, t } from "./lang.ts";
import { exactly, long, sizes, unit, useUnit } from "./length.ts";
import * as names from "./names.ts";
import { Tiles } from "./tiles.ts";
import { flatWall } from "./flat.ts";
import { outlineEditor } from "./outline.ts";
import { dressed } from "./wear.ts";
import type { Answers, Request, Shaped } from "./worker.ts";
import EngineWorker from "./worker.ts?worker&inline";
import ownLicense from "../LICENSE?raw";
import manifoldLicense from "../node_modules/manifold-3d/LICENSE?raw";

setDirection(language);
const named = brand(byTag("h1"), appIcon);
const box = (id: string) => byId(id, HTMLElement);
const icons = iconSet({
  link: {
    d: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  },
  dice: {
    d: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01",
  },
});
const dress = { icons, t };
const toast = page.announcer(box("toast"), 5000);
const busy = page.progress(box("working"));
const desk = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
/** Beside the first, so that pictures of the catalogue never keep a pot waiting. */
const painter = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
/** For the pictures of what can be chosen. */
const looker = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
const writer = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
const rows = new Rows({ t });

/** Runs what a button asks for and says what went wrong. */
function act(work: () => Promise<void>): void {
  work().catch((e: unknown) => {
    if (!(e instanceof Superseded)) toast(t(messageOf(e)));
  });
}

let viewer: SolidsView | undefined;
try {
  viewer = new SolidsView(byId("view", HTMLCanvasElement));
  viewer.measure = long;
} catch (e) {
  toast(t(messageOf(e)));
}
/** The longer side of a picture as a design keeps it, in pixels. */
const SIDE = 600;
const file = designFile(VERSION);
/** What a first visit begins with. */
const first = CATALOGUE.find((s) => s.name === "Soft Serve")?.design ?? toDesign({});
const THEME = "Potzblitz.theme";
/** Whether the page is dark, also before the header has set it. */
function isDark(): boolean {
  const theme = document.documentElement.dataset.theme ?? kept(THEME);
  if (theme === "dark" || theme === "light") return theme === "dark";
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
const state = await OpenWork.start<Design>({
  store: browserStore("Potzblitz"),
  key: "design",
  earlier: undefined,
  first: () => ({ ...first, filaments: usualOn(isDark()) }),
  pack: file.write,
  unpack: (kept) => file.read(kept).design,
  fit: toDesign,
  steps: 100,
  quiet: 0,
  lost: () => {
    toast(t("The browser cannot keep your work for the next visit. Use “Save”."), "lasting");
  },
  changed: (_, by) => {
    // What it says is about what was there before.
    if (by !== "amend") toast.clear();
    show();
  },
});
let built: Shaped | undefined;
/** What files are called. */
const ownName = () => `Potzblitz ${state.now.style || "pot"}`;
const fileName = () => asFile(state.now.name, ownName());

const save = () => {
  saveJson(`${fileName()}.json`, file.write(state.now));
};
const openDesign = async (from: File) => {
  const { design, lost } = file.read(await openJson(from));
  await state.open(design);
  if (lost.length > 0)
    toast(t("Not known to this version, so left out or changed: {0}", lost.join(", ")));
};
const open = () => {
  act(async () => {
    const file = await openFile(".json");
    if (file) await openDesign(file);
  });
};
document.body.dataset.drop = t("Drop a design or a picture");
page.acceptFiles((file) => {
  act(async () => {
    if (!file.type.startsWith("image/")) return openDesign(file);
    putOn("picture", await keptPicture(file, SIDE));
  });
});

/** The pot as the last design left it. */
let lastWorn = "";
/** Another look: what the pot is for and how it is printed stays as it was chosen. */
const wear = (design: Design) => {
  const now = JSON.stringify({ ...state.now, name: "" });
  const next = dressed(state.now, asChosen(), design, usualOn(isDark()));
  // One of the designs as it is can be chosen again; only work of one's own is worth a word.
  const own = asChosen();
  const untouched =
    now === lastWorn ||
    now === JSON.stringify({ ...dressed(state.now, own, own, usualOn(isDark())), name: "" });
  act(async () => {
    await state.open(next);
    lastWorn = JSON.stringify({ ...state.now, name: "" });
    if (!untouched) toast(t("Done. Undo brings your design back."));
  });
};
const designs = gallery({
  chosen: () => state.now.style,
  choose: ({ design, kind }) => {
    wear(design);
    // A face is on the front.
    if (kind === "faces") viewer?.look("front");
  },
  beside: icons.does("dice", t("Surprise me"), () => {
    wear(surprise(Math.random));
  }),
  thumbs: (from, to) => painter.ask({ do: "thumbs", from, to }),
});

const tiles = new Tiles({
  rows,
  now: () => state.now,
  put: (part) => {
    // An empty tile begins large enough to draw on.
    const begins = part.texture === "drawn" && state.now.drawing.length === 0;
    state.change(begins ? { ...part, count: 8, rows: 3 } : part);
  },
  draw: (designs, how) => looker.ask({ do: "looks", designs, ...how }),
});
const drawTiles = () => {
  act(() => tiles.refresh());
};

const about = byId("about", HTMLDialogElement);
aboutBox(about, {
  name: "Potzblitz",
  picture: { src: aboutPicture, alt: t("Plant pots of several kinds, made with this program") },
  lines: [t("Version {0}", VERSION), t("Made by {0}", CREATOR)],
  text: [
    [
      t(
        "Designs plant pots and vases for 3D printers. Everything is computed on this device; nothing is sent anywhere.",
      ),
      " ",
      linkOut("https://github.com/Nusi42/Potzblitz", t("Source code and help")),
      ".",
    ],
  ],
  licences: [
    { name: t("Licence (MIT)"), text: ownLicense },
    { name: t("Manifold, the geometry library (Apache 2.0)"), text: manifoldLicense },
    ...FONT_LICENSES.map(({ name, text }) => ({ name: t("{0}, a font for labels", name), text })),
  ],
  close: t("Close"),
});
/** What 1 kg of filament costs belongs to the user, as the printer does. */
let price = priceOf(kept("Potzblitz.price"));
const priced = priceField(t, (to) => {
  price = to;
  keep("Potzblitz.price", String(to));
  if (built) describe(built);
});
priced.show(price);
/** The rows of the printer and its bed, in the menu. */
const bed = new UserBed({
  storedAs: "Potzblitz.bed",
  earlier: undefined,
  changed: () => {
    show();
  },
});
const printers = printerList(t, (name) => {
  bed.choose(name);
});
const side = (key: "bedWidth" | "bedDepth", label: string) =>
  rows.number(
    label,
    () => bed.now()[key],
    (v) => {
      bed.change({ [key]: v });
    },
    { min: BED_LIMITS[0], max: BED_LIMITS[1], step: 1, far: 420, length: unit },
  );
const bedForEach = filamentBeds(t, {
  get: () => bed.now().oneFilament,
  put: (to) => {
    bed.change({ oneFilament: to });
  },
});
const printing = h(
  "div",
  { class: "rows" },
  rows.follows(
    h("div", { class: "row" }, h("label", { for: "printer" }, t("Printer")), printers),
    () => {
      printers.value = bed.now().printer;
    },
  ),
  side("bedWidth", t("Print bed width")),
  side("bedDepth", t("Print bed depth")),
  rows.follows(bedForEach.element, bedForEach.sync),
  priced.element,
);
const units = lengthChoice(t, {
  get: unit,
  put: (to) => {
    useUnit(to);
    show();
    if (!built) return;
    look();
    describe(built);
  },
});
/** Filaments that nobody has chosen go with the page; all others stay, as those of a file do. */
let wasDark = isDark();
function recolour(): void {
  const dark = isDark();
  if (dark === wasDark) return;
  const { filaments, wears } = state.now;
  if (wears.pot === 0 && sameFilaments(filaments, usualOn(wasDark)))
    state.change({ filaments: usualOn(dark) });
  wasDark = dark;
}
const tools = headTools(box("tools"), dress, {
  work: state,
  reset: {
    run: () => {
      // The filaments are in the printer, whatever is designed.
      const own = state.now.filaments;
      const filaments = isUsual(own) ? usualOn(isDark()) : own;
      const fresh = toDesign({ ...first, filaments, material: state.now.material });
      if (JSON.stringify(fresh) === JSON.stringify(state.now)) return false;
      act(() => state.open(fresh));
      return true;
    },
  },
  open: { tip: t("Open design file…"), run: open },
  save: { tip: t("Keep the design as a file to open again"), run: save },
  language: { now: language, change: changeLanguage },
  theme: {
    storedAs: THEME,
    shown: () => {
      recolour();
      viewer?.draw();
      designs.repaint();
      tiles.repaint();
    },
  },
  settings: [printing, units.element],
  more: [],
  about,
  keys: [],
  say: toast,
});
/** Says which printer it is for, and leads to it in the menu. */
const toPrinter = tools.printerButton(() => {
  const { printer, bedWidth, bedDepth } = bed.now();
  return printer || sizes([bedWidth, bedDepth]);
});

/** What a row sets, for those that a closed group counts when they were changed. */
const sets = new Map<HTMLElement, (d: Design) => unknown>();
const setting = (row: HTMLElement, value: (d: Design) => unknown): HTMLElement => {
  sets.set(row, value);
  return row;
};
/** What the chosen design came with. */
const asChosen = () => CATALOGUE.find((s) => s.name === state.now.style)?.design ?? DEFAULTS;
/** A group of settings; `name` is what its being open is kept under. */
const section = (title: string, name: string, open: boolean, ...own: HTMLElement[]) => {
  const counted = own.filter((row) => sets.has(row));
  return group(
    {
      ...{ title, storedAs: `Potzblitz.open.${name}`, open },
      changed: counted.length
        ? {
            ...{ rows, t },
            count: () => {
              const was = asChosen();
              return counted.filter((row) => {
                const value = sets.get(row);
                const there = !row.hidden && !row.classList.contains("blocked");
                return there && value?.(state.now) !== value?.(was);
              }).length;
            },
          }
        : undefined,
    },
    ...own,
  );
};

/** Has a drawing of what it does shown while it is used. */
const drawn = (key: FigureKey, row: HTMLElement): HTMLElement => {
  row.dataset.key = key;
  return row;
};
/** Numbers that are counted up one by one; the others have a slider. */
const FEW = new Set<string>([
  "sides",
  "tubes",
  "legCount",
  "bands",
  "openRows",
  "colours",
  "times",
  "strands",
  "gap",
  "around",
  "hangCount",
]);
const number = (key: NumberKey, label: string, o: Partial<NumberRow> = {}) =>
  setting(
    drawn(
      key,
      rows.number(
        label,
        () => state.now[key],
        (v) => {
          state.change({ [key]: v });
        },
        {
          min: LIMITS[key][0],
          max: LIMITS[key][1],
          step: 1,
          ...(FEW.has(key) ? { count: true as const } : {}),
          ...o,
        },
      ),
    ),
    (d) => d[key],
  );
type Choice =
  | "material"
  | "aroundWater"
  | "rest"
  | "leaning"
  | "repeat"
  | "morph"
  | "water"
  | "use"
  | "legs"
  | "stripes"
  | "zoneEdge";
const list = <K extends Choice>(
  key: K,
  label: string,
  all: Record<Design[K], string>,
  o: RowOptions = {},
) =>
  setting(
    rows.list<Design[K]>(
      label,
      () => names.options(all),
      () => state.now[key],
      (v) => {
        state.change({ [key]: v });
      },
      o,
    ),
    (d) => d[key],
  );
const onOff = (
  key:
    | ("smooth" | "overflow" | "solid" | "stripesInTurn")
    | ("inlaid" | "patternBelow" | "leftwards")
    | ("openWithin" | "trayPattern" | "hangStrong"),
  label: string,
  o: RowOptions = {},
) =>
  setting(
    rows.onOff(
      label,
      () => state.now[key],
      (v) => {
        state.change({ [key]: v });
      },
      o,
    ),
    (d) => d[key],
  );
/** Why a setting does nothing now. */
const unless = (works: (d: Design) => boolean, why: string) => ({
  blocked: () => (works(state.now) ? undefined : why),
});
/** A setting that is only there where a choice above it has a use for it. */
const only = (works: (d: Design) => boolean) => ({ when: () => works(state.now) });
const hangs = (d: Design) => d.use === "hang" && !d.solid;
const noHollow = t("In vase mode there is no hollow.");
const tubes = (d: Design) => d.water === "tubes" && !d.solid;
const face = (d: Design) => d.texture === "none" || FACES.includes(d.texture);
const reservoir = (d: Design) => (d.water === "cup" || d.water === "cord") && !d.solid;
const hiddenTray = (d: Design) => d.water === "tray" && !d.solid;
const leans = (d: Design) => d.leaning !== "none" && (d.solid || !straight(d));
const drawnOn = (d: Design) => d.texture === "drawn";
const repeats = (...all: Design["repeat"][]) => only((d) => drawnOn(d) && all.includes(d.repeat));
const shaped = (d: Design) => d.section !== "round";
const patterned = (d: Design) => d.texture !== "none";
/** Whether there are places without the pattern. */
const bordered = (d: Design) =>
  patterned(d) && (d.plain > 0 || d.plainTilt > 0 || d.patternWide < 1);
const wrapped = (d: Design) => d.water === "wrap" && !d.solid;
/** The patterns that are the same all around, or from the foot to the rim. */
const ROUND: readonly Design["texture"][] = ["rings", "terraces"];
const UPRIGHT: readonly Design["texture"][] = ["ribs", "flutes", "pleats", "drape"];
const RESTS_NAMED = Object.fromEntries(RESTS.map((rest) => [rest, names.TEXTURE[rest]])) as Record<
  Design["rest"],
  string
>;
/** Those in which chance has a part. */
const CHANCE: readonly Design["texture"][] = [
  ...(["cracks", "pebbles", "facets", "bark", "hammered", "maze"] as const),
  ...(["spots", "terrazzo", "veins", "contours", "craters", "twigs", "grain"] as const),
];
const byChance = (d: Design) =>
  CHANCE.includes(d.texture) || (bordered(d) && CHANCE.includes(d.rest));
const opened = (d: Design) => d.open !== "none" && !d.solid && d.water !== "tubes";

/** Why no other pots can join this one. */
const ALONE: Record<Alone, string> = {
  vase: noHollow,
  place: t("Only pots that stand without legs can join."),
  round: t("Only pots that are round from above can join."),
  leans: t("A pot that leans cannot join others."),
  open: t("Pots with openings cannot join."),
};

/** A row that chooses a filament by its colour. */
const filamentRow = (
  part: PartName,
  label: string,
  o: RowOptions & { asPot?: boolean } = {},
): HTMLElement => {
  const { asPot, ...options } = o;
  const choice = filamentChoice({
    id: `wears-${part}`,
    label,
    t,
    all: () => state.now.filaments,
    none: asPot
      ? {
          label: t("As the pot"),
          icon: () => icons.icon("link"),
          colours: () => {
            const f = state.now.filaments[state.now.wears.pot];
            return f ? (f.cycle.length > 1 ? f.cycle : [f.colour]) : [];
          },
        }
      : undefined,
    get: () => state.now.wears[part],
    put: (i) => {
      state.change({ wears: { ...state.now.wears, [part]: i } });
    },
    narrow: false,
  });
  return setting(
    rows.row(label, rows.follows(choice.element, choice.sync), options),
    (d) => d.wears[part],
  );
};
/** Which filament a part is printed in, while there is such a part and a choice. */
const wornBy = (part: PartName, label: string) =>
  filamentRow(part, label, {
    when: () =>
      state.now.filaments.length > 1 &&
      built?.parts.some((p) => p.name === part && p.colour === undefined) === true,
  });
function changeFilament(i: number, to: Partial<Filament>): void {
  const all = state.now.filaments.map((f, k) => (k === i ? { ...f, ...to } : f));
  state.change({ filaments: all });
}
const filaments = filamentList({
  id: "filament",
  label: t("Filaments in the printer"),
  icons,
  t,
  all: () => state.now.filaments,
  change: changeFilament,
  added: (colour) => {
    state.change({ filaments: [...state.now.filaments, plain(colour)] });
  },
  bare: undefined,
  remove: (i) => {
    const wears = Object.fromEntries(
      Object.entries(state.now.wears).map(([part, n]) => [
        part,
        afterRemoval(n, i, Math.min(0, WEARS[part as PartName])),
      ]),
    ) as Wears;
    state.change({ filaments: state.now.filaments.filter((_, k) => k !== i), wears });
  },
  least: 1,
  most: MOST_FILAMENTS,
  more: undefined,
  form: () => "",
  finishes: {
    of: (i) => state.now.filaments[i]?.finish ?? "matt",
    put: (i, finish) => {
      changeFilament(i, { finish });
    },
  },
  turns: {
    of: (i) => state.now.filaments[i] ?? plain(CREAM),
    put: (i, to) => {
      changeFilament(i, to);
    },
  },
});

/** Which filament a place on the pot has, if one of its own. */
const zoneIn = (
  zone: Zone,
  {
    label,
    missing,
    ...o
  }: RowOptions & { label?: string; missing?: () => string | undefined } = {},
) =>
  filamentRow(zone, label ?? names.PART[zone], {
    blocked: () => oneFilament() ?? missing?.(),
    asPot: WEARS[zone] === AS_POT,
    ...o,
  });
/** Why the pot has no places in other filaments now. */
const oneFilament = () =>
  state.now.solid
    ? t("In vase mode the pot has one filament.")
    : state.now.filaments.length < 2
      ? t("Add a second filament first.")
      : undefined;
const striped = (d: Design) => zoned(d, "stripes");
const edged = (d: Design) => zoned(d, "rim") || zoned(d, "foot");
const MIX_KEYS = Object.keys(names.MIX) as Mix[];
/** Why a mix does nothing for the pot of now. */
const noMix = (mix: Mix): string => {
  if (state.now.solid) return t("In vase mode the pot has one filament.");
  if (mix !== "pattern" && mix !== "flush") return "";
  if (!patterned(state.now)) return t("There is no pattern.");
  return mix === "flush" && faceted(state.now) ? t("Flat faces are the wall itself.") : "";
};

/**
 * Puts a picture or a text on the pot. A new one gets a filament of its own where several were
 * chosen: with the usual list nobody has said that the printer can change them. It is looked at
 * once from the front, where it is.
 */
function putOn(which: "picture" | "text", what: string): void {
  const { solid, filaments, wears, [which]: was } = state.now;
  const isNew = was.what.trim() === "" && what.trim() !== "";
  const own =
    isNew &&
    was.look === "raised" &&
    !solid &&
    filaments.length > 1 &&
    chosenByUser(filaments, USUAL);
  state.change({
    [which]: { ...was, what, ...(own ? { look: "raisedPart" as const } : {}) },
    ...(own && wears[which] === wears.pot
      ? { wears: { ...wears, [which]: (wears.pot + 1) % filaments.length } }
      : {}),
  });
  if (isNew && was.around === 0) viewer?.look("front");
}

/** The settings of the picture or of the text. */
function markGroup(which: "picture" | "text"): HTMLDetailsElement {
  const set = (part: Partial<Mark>) => {
    state.change({ [which]: { ...state.now[which], ...part } });
  };
  const mark = () => state.now[which];
  const when = () => mark().what.trim() !== "";
  const number = (key: MarkNumber, label: string, o: Partial<NumberRow> = {}) =>
    setting(
      drawn(
        `${which}.${key}`,
        rows.number(
          label,
          () => mark()[key],
          (v) => {
            set({ [key]: v });
          },
          {
            min: MARK_LIMITS[key][0],
            max: MARK_LIMITS[key][1],
            step: 1,
            when,
            // "around" are degrees here, not pots.
            ...(key === "times" || key === "colours" ? { count: true as const } : {}),
            ...o,
          },
        ),
      ),
      (d) => d[which][key],
    );
  const flat = flatWall(which, {
    get: () => state.now,
    flat: () => built?.flat ?? {},
    colour: (name) =>
      built?.parts.some((p) => p.name === name)
        ? state.now.filaments[Math.max(0, state.now.wears[name])]?.colour
        : undefined,
    // Each pull is a step of its own, however soon the next one follows.
    put: (part) => {
      state.change({ [which]: { ...mark(), ...part } }, "");
    },
  });
  const own: HTMLElement[] = [];
  if (which === "picture") {
    const shown = h("img", { alt: t("Picture") });
    const remove = button(t("Remove"), () => {
      set({ what: "" });
    });
    const pick = button(t("Choose a picture…"), () => {
      act(async () => {
        const file = await openFile("image/*,.svg");
        if (file) putOn("picture", await keptPicture(file, SIDE));
      });
    });
    own.push(
      setting(
        rows.follows(h("div", { class: "picture" }, shown, pick, remove), () => {
          shown.hidden = remove.hidden = mark().what === "";
          if (!shown.hidden && shown.src !== mark().what) shown.src = mark().what;
        }),
        (d) => d[which].what,
      ),
      setting(
        rows.list(
          t("Turn it into"),
          () => names.options(names.CONVERT),
          () => mark().convert,
          (convert) => {
            set({ convert });
          },
          { when },
        ),
        (d) => d[which].convert,
      ),
      setting(
        rows.list(
          t("Colours come from"),
          () => names.options(names.COLOUR_FROM),
          () => mark().colourFrom,
          (colourFrom) => {
            set({ colourFrom });
          },
          { when: () => when() && mark().convert === "colours" },
        ),
        (d) => d[which].colourFrom,
      ),
      number("colours", t("Number of colours"), {
        when: () => when() && mark().convert === "colours" && mark().colourFrom === "picture",
      }),
      setting(
        rows.onOff(
          t("Swap dark and light"),
          () => mark().invert,
          (invert) => {
            set({ invert });
          },
          { when: () => when() && mark().convert !== "colours" },
        ),
        (d) => d[which].invert,
      ),
    );
  } else {
    const input = h("input", { type: "text", maxlength: 200, autocomplete: "off" });
    input.addEventListener("change", () => {
      putOn("text", input.value);
    });
    own.push(
      rows.row(
        t("Text"),
        rows.follows(input, () => {
          if (document.activeElement !== input || input.value.trim() === "")
            input.value = mark().what;
        }),
      ),
      setting(
        rows.list(
          t("Font"),
          () => FONTS.map((f) => [f.value, t(f.label)] as const),
          () => mark().font,
          (font) => {
            set({ font });
          },
          { when },
        ),
        (d) => d[which].font,
      ),
    );
  }
  return section(
    which === "picture" ? t("Picture") : t("Text"),
    which,
    false,
    ...own,
    setting(
      rows.list(
        t("Look"),
        () => names.options(names.LOOK),
        () => mark().look,
        (look) => {
          set({ look });
        },
        { when },
      ),
      (d) => d[which].look,
    ),
    wornBy(which, t("Filament")),
    rows.follows(flat.element, flat.show),
    number("size", t("Height"), {
      length: unit,
      far: 150,
      used: () => {
        const flat = built?.flat[which];
        if (!flat) return undefined;
        const really = 2 * placed(state.now, mark(), flat.size).half;
        return really < mark().size - 0.5 ? long(Math.round(really)) : undefined;
      },
    }),
    number("depth", t("Depth"), {
      length: unit,
      step: 0.1,
      far: 3,
      used: () => {
        const used = depthOf(state.now, mark());
        return used < mark().depth ? exactly(used) : undefined;
      },
    }),
    number("up", t("Position in height"), { times: 100, unit: "%" }),
    number("around", t("Position around"), { unit: "°" }),
    number("times", t("Times around")),
  );
}
const outline = outlineEditor({
  label: t("Outline"),
  get: () => state.now,
  put: (o) => {
    state.change({ outline: o });
  },
});
const drawing = drawingEditor({
  get: () => state.now,
  put: (part) => {
    state.change(part);
  },
});
const settings = box("settings");
settings.setAttribute("aria-label", t("Settings"));
byId("view", HTMLCanvasElement).setAttribute(
  "aria-label",
  t(
    "3D view. Drag to turn, scroll to zoom, right-drag to move; arrow keys and plus and minus work too.",
  ),
);
const watering = section(
  t("Watering"),
  "water",
  true,
  list(
    "water",
    t("Water"),
    names.WATER,
    unless((d) => !d.solid, noHollow),
  ),
  number("reservoir", t("Water level"), {
    length: unit,
    far: 80,
    ...only((d) => reservoir(d) || hiddenTray(d)),
    used: () => {
      const deep = trayWater(state.now);
      return state.now.water === "tray" && deep !== state.now.reservoir ? long(deep) : undefined;
    },
  }),
  onOff("overflow", t("Overflow hole"), only(reservoir)),
  number("trayHigh", t("Height of the tray"), { times: 100, unit: "%", ...only(wrapped) }),
  number("tubes", t("Number of tubes"), only(tubes)),
  number("tubeWidth", t("Tube diameter"), { length: unit, step: 0.5, ...only(tubes) }),
);
const place = section(
  t("Place"),
  "place",
  true,
  list(
    "use",
    t("Place"),
    names.USE,
    unless((d) => !d.solid, noHollow),
  ),
  number("hangCount", t("Number of holes"), only(hangs)),
  number("hangHole", t("Hole size"), { length: unit, step: 0.5, ...only(hangs) }),
  number("hangBelow", t("Distance from the rim"), {
    length: unit,
    ...only(hangs),
    // Too close to it they would tear out.
    used: () => {
      const really = cordsBelow(state.now);
      return really === state.now.hangBelow ? undefined : long(really);
    },
  }),
  onOff("hangStrong", t("Strengthen the holes"), {
    help: t("A thicker ring inside the wall around each hole."),
    ...only(hangs),
  }),
  list(
    "legs",
    t("Legs"),
    names.LEGS,
    unless((d) => d.use === "stand" || d.solid, t("Only for a pot that stands.")),
  ),
  number("legCount", t("Number of legs"), only(onLegs)),
  number("legHeight", t("Leg height"), { length: unit, far: 120, ...only(onLegs) }),
);
const marks = { picture: markGroup("picture"), text: markGroup("text") };
const shape = section(
  t("Shape"),
  "shape",
  false,
  setting(drawn("outline", rows.follows(outline.element, outline.show)), (d) => d.outline.join()),
  drawn("smooth", onOff("smooth", t("Curved outline"))),
  setting(tiles.row("section", t("From above"), names.SECTION), (d) => d.section),
  number("sides", t("Corners"), {
    ...only(
      (d) => !["round", "oval", "heart", "drop", "lens", "pebble", "box"].includes(d.section),
    ),
  }),
  number("sharp", t("Strength"), {
    times: 100,
    unit: "%",
    ...only(shaped),
  }),
  drawn("morph", list("morph", t("Where"), names.MORPH, only(shaped))),
  number("twist", t("Twist"), { unit: "°" }),
  list("leaning", t("Posture"), names.LEANING, {
    blocked: () =>
      straight(state.now) && !state.now.solid
        ? t("Only a pot that stands, without openings, closed or with a saucer, can lean.")
        : undefined,
  }),
  number("lean", t("How far aside"), { times: 100, unit: "%", ...only(leans) }),
  number("leanTo", t("To which side"), { unit: "°", ...only(leans) }),
);
const onPot = section(
  t("Filaments on the pot"),
  "onPot",
  true,
  tiles.buttons(
    MIX_KEYS.map((mix) => ({
      label: names.MIX[mix],
      of: (d) => ({ ...d, ...mixed(d, mix) }),
      why: () => noMix(mix),
      press: () => {
        state.change(mixed(state.now, mix));
      },
    })),
  ),
  zoneIn("pattern", {
    missing: () => (patterned(state.now) ? undefined : t("There is no pattern.")),
  }),
  onOff("inlaid", t("Flush in the wall"), {
    help: t("The pattern does not stand out, only its colour is seen."),
    when: () => zoned(state.now, "pattern"),
    blocked: () => (faceted(state.now) ? t("Flat faces are the wall itself.") : undefined),
  }),
  zoneIn("inside"),
  zoneIn("rim"),
  number("rimZone", t("Height of the rim"), {
    times: 100,
    unit: "%",
    ...only((d) => zoned(d, "rim")),
  }),
  zoneIn("foot"),
  number("footZone", t("Height of the foot"), {
    times: 100,
    unit: "%",
    ...only((d) => zoned(d, "foot")),
  }),
  list("zoneEdge", t("Their edge"), names.EDGE, only(edged)),
  number(
    "zoneWaves",
    t("Number"),
    only((d) => edged(d) && !["straight", "slant"].includes(d.zoneEdge)),
  ),
  number("zoneTilt", t("Slant"), {
    times: 100,
    unit: "%",
    ...only((d) => edged(d) && d.zoneEdge === "slant"),
  }),
  list("stripes", t("Stripes"), names.STRIPES, { blocked: oneFilament }),
  onOff("stripesInTurn", t("All filaments in turn"), only(striped)),
  zoneIn("stripes", { label: t("Filament"), when: () => striped(state.now) }),
  number(
    "stripeRows",
    t("Number upwards"),
    only((d) => striped(d) && d.stripes !== "upright"),
  ),
  number(
    "stripeCount",
    t("Number around"),
    only((d) => striped(d) && d.stripes !== "rings"),
  ),
  number("stripeWide", t("Width"), {
    times: 100,
    unit: "%",
    step: 0.05,
    ...only((d) => striped(d) && d.stripes !== "checks"),
  }),
  number("stripeTurns", t("Turns around the pot"), {
    step: 0.05,
    ...only((d) => striped(d) && ["upright", "checks"].includes(d.stripes)),
  }),
  number("stripeAround", t("Position around"), {
    unit: "°",
    ...only((d) => striped(d) && ["upright", "checks"].includes(d.stripes)),
  }),
);
settings.append(
  section(t("Design"), "design", true, rows.follows(designs.element, designs.show)),
  section(
    t("Size"),
    "size",
    true,
    number("height", t("Height"), { length: unit, far: 300 }),
    number("diameter", t("Diameter"), { length: unit, far: 300 }),
    onOff("solid", t("Vase mode"), {
      help: t(
        "The file holds a full body. Turn on vase mode in the slicer, too: it prints only the outside, as one thin wall.",
      ),
    }),
    rows.row(t("Printer"), rows.follows(toPrinter.element, toPrinter.sync)),
  ),
  place,
  watering,
  section(
    t("Filaments in the printer"),
    "filaments",
    true,
    list("material", t("Material"), names.MATERIALS, {
      help: t(
        "It decides how much the print weighs. For a cautious estimate of how much it carries, from data sheets and never tested. Prints differ a lot, and a load that stays weakens plastic over the months. Never hang it above people.",
      ),
    }),
    rows.follows(filaments.element, filaments.sync),
    ...(Object.keys(names.PART) as PartName[])
      .filter((part) => !(part in marks) && !ZONES.some((zone) => zone === part))
      .map((part) => wornBy(part, names.PART[part])),
  ),
  shape,
  section(
    t("Rim"),
    "rim",
    false,
    setting(tiles.row("rim", t("Shape"), names.RIM), (d) => d.rim),
    number("rimCount", t("Number"), {
      ...only((d) => !["flat", "slant", "ears"].includes(d.rim)),
    }),
    number("rimHeight", t("Height"), { length: unit, ...only((d) => d.rim !== "flat") }),
  ),
  section(
    t("Pattern"),
    "pattern",
    false,
    setting(tiles.row("texture", t("Pattern"), names.TEXTURE), (d) => d.texture),
    setting(
      rows.follows(drawing.element, () => {
        drawing.element.hidden = !drawnOn(state.now);
        drawing.show();
      }),
      (d) => JSON.stringify(d.drawing),
    ),
    list("repeat", t("Repeat"), names.REPEAT, only(drawnOn)),
    number("count", t("Number around"), {
      far: 60,
      used: () =>
        (state.now.texture === "gem" || state.now.texture === "facets") && state.now.count < 3
          ? "3"
          : undefined,
      ...only((d) => !face(d) && !ROUND.includes(d.texture)),
    }),
    number("rows", t("Number upwards"), {
      far: 40,
      ...only(
        (d) => !face(d) && !UPRIGHT.includes(d.texture) && !(drawnOn(d) && d.repeat === "diagonal"),
      ),
    }),
    number("shift", t("Move each row on"), { times: 100, unit: "%", ...repeats("all") }),
    number("strands", t("Garlands"), repeats("diagonal")),
    number("gap", t("Free rows between them"), repeats("diagonal")),
    onOff("leftwards", t("Climbs to the left"), repeats("diagonal")),
    number("drawUp", t("Position in height"), {
      times: 100,
      unit: "%",
      ...repeats("around", "once"),
    }),
    number("drawAround", t("Position around"), { unit: "°", ...repeats("up", "once") }),
    number("depth", t("Depth"), {
      length: unit,
      step: 0.5,
      ...only(patterned),
      blocked: () => (flush(state.now) ? t("The pattern lies flush in the wall.") : undefined),
    }),
    number("plain", t("Plain foot"), {
      times: 100,
      unit: "%",
      ...only(patterned),
    }),
    number("plainTilt", t("Slant of its border"), { times: 100, unit: "%", ...only(patterned) }),
    onOff(
      "patternBelow",
      t("Pattern below the border"),
      only((d) => patterned(d) && (d.plain > 0 || d.plainTilt > 0)),
    ),
    number("patternWide", t("How far around"), { times: 100, unit: "%", ...only(patterned) }),
    number("patternAround", t("Position around"), {
      unit: "°",
      ...only((d) => patterned(d) && (d.patternWide < 1 || d.plainTilt > 0)),
    }),
    list("rest", t("Pattern on the rest"), RESTS_NAMED, only(bordered)),
    number("restCount", t("Number around"), {
      far: 60,
      ...only((d) => bordered(d) && d.rest !== "none" && !ROUND.includes(d.rest)),
    }),
    number("restRows", t("Number upwards"), {
      far: 40,
      ...only((d) => bordered(d) && d.rest !== "none" && !UPRIGHT.includes(d.rest)),
    }),
    number("seed", t("Variant"), {
      far: 50,
      ...only(byChance),
    }),
    onOff("trayPattern", t("The tray has the pattern, too"), {
      when: () => wrapped(state.now) && patterned(state.now),
      blocked: () => (faceted(state.now) ? t("Flat faces are the wall itself.") : undefined),
    }),
  ),
  section(
    t("Openings"),
    "open",
    false,
    setting(
      tiles.row(
        "open",
        t("Shape"),
        names.OPEN,
        unless((d) => !d.solid && d.water !== "tubes", t("A full pot has no openings.")),
      ),
      (d) => d.open,
    ),
    ...(
      [
        ["openCount", t("Number around"), {}],
        ["openRows", t("Number upwards"), {}],
        ["bar", t("Bars between them"), { length: unit, step: 0.1 }],
      ] as const
    ).map(([key, label, o]) =>
      number(key, label, {
        ...o,
        ...only(opened),
      }),
    ),
    number("seed", t("Variant"), {
      far: 50,
      ...only((d) => opened(d) && d.open === "cells" && !byChance(d)),
    }),
    onOff(
      "openWithin",
      t("Only where the pattern is"),
      only((d) => opened(d) && bordered(d)),
    ),
  ),
  section(
    t("Pots that join"),
    "around",
    false,
    number("around", t("Pots around it"), {
      help: t(
        "They slide together from above. Each is closed by itself, so nothing leaks between them, and together they can be larger than the print bed.",
      ),
      blocked: () => {
        const why = alone(state.now);
        return why && ALONE[why];
      },
    }),
    number("aroundWide", t("Their size"), { times: 100, unit: "%", ...only(grouped) }),
    number("aroundOut", t("How far out they stand"), { times: 100, unit: "%", ...only(grouped) }),
    list("aroundWater", t("Watering of the others"), names.AROUND_WATER, only(grouped)),
    number("aroundPlay", t("Clearance of the joints"), {
      length: unit,
      step: 0.05,
      ...only(grouped),
    }),
    rows.shownWhen(fitTestRow({ t, id: "fit-around", act, save: saveFitTest }), () =>
      grouped(state.now),
    ),
  ),
  section(
    t("Grooves for filament"),
    "bands",
    false,
    number("bands", t("Number"), {
      ...unless((d) => d.solid || d.wall >= GROOVED_WALL, t("The wall is too thin for grooves.")),
      used: () => {
        const n = grooves(state.now).length;
        return n < state.now.bands ? String(n) : undefined;
      },
    }),
    number("bandGap", t("Distance"), {
      length: unit,
      far: 25,
      ...only((d) => d.bands > 1),
    }),
    number("bandsUp", t("Position in height"), {
      times: 100,
      unit: "%",
      ...only((d) => d.bands > 0),
    }),
  ),
  onPot,
  marks.picture,
  marks.text,
  section(
    t("Wall"),
    "wall",
    false,
    number("wall", t("Wall thickness"), {
      length: unit,
      step: 0.1,
      ...unless((d) => !d.solid, noHollow),
    }),
    number("floor", t("Floor thickness"), {
      length: unit,
      step: 0.1,
      ...unless((d) => !d.solid, noHollow),
    }),
  ),
);

const figures = new Figures();
/** What the setting in use does, over the view. */
const inset = new Inset({
  panel: settings,
  view: box("stage"),
  content: (row, first) => figures.of(row.dataset.key as FigureKey, state.now, first),
});
box("stage").append(inset.element);

/** Where the settings of a part are; of the pot, those of its shape. */
const settingsOf = (part: PartName): HTMLDetailsElement =>
  part === "pot"
    ? shape
    : part === "legs"
      ? place
      : part in marks
        ? marks[part as "text"]
        : ZONES.some((zone) => zone === part)
          ? onPot
          : watering;
if (viewer) {
  viewer.aimAt = ({ part }) => {
    const name = built?.parts[part]?.name;
    // The pot is nearly everything there is to see: it keeps its colour.
    return name && { parts: name === "pot" ? [] : [part], title: names.PART[name] };
  };
  viewer.choose = ({ part }) => {
    const name = built?.parts[part]?.name;
    const its = name && settingsOf(name);
    if (!its) return;
    folding.open();
    its.open = true;
    its.scrollIntoView({ block: "start", behavior: "smooth" });
  };
}

// Opening a group shows its pictures.
settings.addEventListener("toggle", drawTiles, true);

const folding = foldable(byTag("main"), { t, part: "pot", share: () => 0.48 });
const files = exportArea(byTag("footer"), {
  t,
  formats: FORMATS.map((value) => ({ value, label: value.toUpperCase() })),
  storedAs: "Potzblitz.format",
  name: {
    get: () => state.now.name,
    put: (name) => {
      state.change({ name });
    },
    usual: ownName,
  },
  act,
  run: async (format: Format) => {
    const design = state.now;
    await written({ do: "save", design, name: fileName(), format, bed: bed.now() });
  },
  first: folding.button,
});
/** Has a file made, and saves it. */
async function written(q: Extract<Request, { do: "save" | "fit" }>): Promise<void> {
  const done = busy(t("Building the parts…"));
  try {
    saveFile(await writer.ask(q));
  } finally {
    done();
  }
}
/** A small print for the clearance of the joints, in the format that is chosen for the pot. */
async function saveFitTest(): Promise<void> {
  const [design, format] = [state.now, files.format()];
  await written({ do: "fit", design, name: "Potzblitz fit test", format, bed: bed.now() });
}

/** Litres from one on, else ml. */
const amount = (ml: number) =>
  ml >= 1000 ? `${Number((ml / 1000).toFixed(1))}\u00a0l` : `${Math.round(ml / 5) * 5}\u00a0ml`;
/** How much room pots that join take, put together. */
function acrossAll(parts: Shaped["parts"]): [number, number] {
  const ends = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { fits, positions } of parts) {
    const [at, [x, y]] = "positions" in fits ? [fits.positions, [0, 0]] : [positions, fits];
    for (let i = 0; i < at.length; i += 3) {
      ends[0] = Math.min(ends[0] ?? 0, (at[i] ?? 0) + x);
      ends[1] = Math.max(ends[1] ?? 0, (at[i] ?? 0) + x);
      ends[2] = Math.min(ends[2] ?? 0, (at[i + 1] ?? 0) + y);
      ends[3] = Math.max(ends[3] ?? 0, (at[i + 1] ?? 0) + y);
    }
  }
  const [left = 0, right = 0, front = 0, back = 0] = ends;
  return [Math.round(right - left), Math.round(back - front)];
}

function describe(shaped: Shaped): void {
  const { parts, holds, water, steep, problems, taken } = shaped;
  const [pot] = parts;
  const laid = laidOut(parts, bed.now(), state.now);
  const { layout } = laid;
  const { of } = worn(parts, state.now);
  const onBed = partsOnBeds(parts, laid).map((bed) =>
    bed.flatMap((i) => {
      const part = parts[i];
      return part ? [{ ...part, filament: of[i] ?? 0 }] : [];
    }),
  );
  const size = pot ? sizes(pot.size) : "";
  const others = [
    ...new Set(
      parts.filter((p) => !ZONES.some((zone) => zone === p.name)).map((p) => names.PART[p.name]),
    ),
  ];
  const all = grouped(state.now) ? acrossAll(parts) : undefined;
  const { material } = state.now;
  const takes = estimated(taken, layout.plates, MATERIAL[material].name);
  const load =
    shaped.strain === undefined
      ? undefined
      : carries(shaped.strain, material, {
          holds,
          pot: takes.weight,
        });
  const kg = (v: number) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
  files.facts([
    [
      size,
      ...(holds > 0 ? [t("holds {0}", amount(holds))] : []),
      ...(water > 0 ? [t("reservoir {0}", amount(water))] : []),
      ...(all ? [t("together {0}", sizes(all))] : []),
    ].join(" · "),
    others.length > 1
      ? [others.join(", "), onBeds(layout.plates, t)].filter(Boolean).join(" · ")
      : "",
    takenText(takes, price, t),
    changesText(filamentChanges(onBed, LAYER), t),
    load
      ? t(
          "Full of wet soil about {0} kg. In {1} likely safe up to {2} kg, may break from about {3} kg.",
          kg(load.full),
          MATERIAL[material].name,
          kg(load.safe),
          kg(load.breaks),
        )
      : "",
  ]);
  files.notes([
    ...(layout.tooLarge.length > 0 ? [tooLarge(t, tools.toPrinter)] : []),
    ...problems.map((p) => ({ text: names.lacking(p), wrong: true })),
    ...(load?.zone === "breaks"
      ? [
          {
            text: t(
              "Full of wet soil it may break. Do not use it like this: make it smaller, its wall thicker or its legs shorter.",
            ),
            wrong: true,
          },
        ]
      : []),
    ...(load?.zone === "unsure"
      ? [
          {
            text: t(
              "Full of wet soil it is heavier than what is likely safe. Make it smaller, its wall thicker or its legs shorter.",
            ),
            wrong: false,
          },
        ]
      : []),
    ...(load && material === "pla"
      ? [
          {
            text: t(
              "PLA gets soft in the sun and gives way. Outdoors PETG is better, and ASA is best.",
            ),
            wrong: false,
          },
        ]
      : []),
    ...(steep > STEEP
      ? [{ text: t("Some places lean out far and may need supports."), wrong: false }]
      : []),
  ]);
}

/** How often it was asked to show something. */
let asked = 0;
/** What was built last, without the name, which changes nothing of it. */
let shownFor = "";
let view: View = VIEWS.find((v) => v === kept("Potzblitz.view")) ?? VIEWS[0];
const look = () => {
  if (!built || !viewer) return;
  const { solids, beds } = arranged(built.parts, view, bed.now(), state.now);
  viewer.show(
    solids,
    {
      square: 10,
      layer: LAYER,
      beds,
      // On a bed those of all together say nothing.
      measured: view === "parts" ? "first" : "all",
    },
    // The pot alone is looked at from where one saw it with its parts, to compare.
    view === "parts" ? "bed" : "pot",
  );
  looks.sync();
};
const views = h(
  "div",
  { class: "segments words", role: "radiogroup", "aria-label": t("View") },
  ...radios(
    "view-of",
    VIEWS.map((value) => ({
      value,
      label: names.VIEW[value],
      inside: h("span", {}, names.VIEW[value]),
    })),
    (chosen: View) => {
      view = chosen;
      keep("Potzblitz.view", view);
      look();
    },
  ).map(({ element, input, value }) => {
    input.checked = value === view;
    return element;
  }),
);
const looks = lookButtons(dress, {
  canvas: box("view"),
  keys: "digits",
  look: (from) => viewer?.look(from),
  plain: {
    storedAs: "Potzblitz.plain",
    show: (plain) => {
      if (viewer) viewer.plain = plain;
    },
  },
  cut: {
    open: (open) => {
      if (viewer) viewer.cut = open ? [0, -1, 0, 0] : undefined;
    },
    why: () =>
      view === "parts"
        ? t("On the print bed nothing is cut open.")
        : state.now.solid
          ? t("In vase mode there is no hollow.")
          : undefined,
  },
});
box("model").append(h("div", { id: "views" }, views), looks.element);

const still = page.steady(settings);
function show(): void {
  still(() => {
    rows.sync(settings);
  }, "pot");
  rows.sync(printing);
  tools.sync();
  inset.show();
  named(state.now.name);
  files.sync();
  const wanted = JSON.stringify({ ...state.now, name: "", bed: bed.now() });
  if (wanted === shownFor) return;
  shownFor = wanted;
  const { filaments, wears } = state.now;
  const colour = filaments[wears.pot]?.colour ?? TERRACOTTA;
  if (document.body.style.getPropertyValue("--part") !== colour) {
    document.body.style.setProperty("--part", colour);
    designs.repaint();
    tiles.repaint();
  }
  document.body.dataset.ready = "false";
  const mine = ++asked;
  act(async () => {
    const done = busy(t("Building the parts…"));
    try {
      // While a slider moves, each finished one is shown, and then the newest.
      built = await desk.ask({ do: "build", design: state.now });
      // Which parts there are is known only now.
      rows.sync(settings);
      look();
      describe(built);
      if (mine !== asked) return;
      document.body.dataset.ready = "true";
      drawTiles();
    } catch (e) {
      if (mine === asked) shownFor = "";
      throw e;
    } finally {
      done();
    }
  });
}
show();
designs.reveal();
act(() => designs.load());
if (import.meta.env.PROD) page.keepOffline();
