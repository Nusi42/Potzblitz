// The page: settings on the left, the solid in 3D, and its file.
import type { PartName } from "../engine/build.ts";
import aboutPicture from "../docs/media/about.png?inline";
import { CATALOGUE } from "../engine/catalogue.ts";
import {
  LIMITS,
  toDesign,
  type Design,
  type NumberKey,
  fromFile,
  toFile,
} from "../engine/design.ts";
import {
  AS_POT,
  plain,
  CREAM,
  MOST_FILAMENTS,
  TERRACOTTA,
  WEARS,
  worn,
  type Filament,
  type Wears,
} from "../engine/filaments.ts";
import { FORMATS, laidOut, onBeds as partsOnBeds, type Format } from "../engine/files.ts";
import { LAYER, SPOOLS } from "../engine/spool.ts";
import { STEEP, surprise } from "../engine/surprise.ts";
import { GROOVED_WALL, grooves, trayWater } from "../engine/extras.ts";
import { radios } from "../kit/ui/controls.ts";
import { aboutBox, linkOut } from "../kit/ui/about.ts";
import { CREATOR } from "../kit/ui/creator.ts";
import { button, byId, h } from "../kit/ui/dom.ts";
import { openFile, openJson, saveFile, saveJson } from "../kit/ui/files.ts";
import { iconSet } from "../kit/ui/icons.ts";
import { setDirection } from "../kit/ui/lang.ts";
import * as page from "../kit/ui/page.ts";
import { MARK_LIMITS, depthOf, type Mark, type MarkNumber } from "../engine/marks.ts";
import { FONT_LICENSES } from "../kit/print/font-licenses.ts";
import { FONTS } from "../kit/print/text.ts";
import { keptPicture } from "../kit/ui/pictures.ts";
import { group, Rows, type NumberRow, type RowOptions } from "../kit/ui/rows.ts";
import { onBeds, priceField, priceOf, takenText } from "../kit/ui/filament.ts";
import { afterRemoval, filamentChoice, filamentList } from "../kit/ui/filaments.ts";
import { Inset } from "../kit/ui/inset.ts";
import { headTools, lookButtons, printerList } from "../kit/ui/tools.ts";
import { CHANGE, changes, estimated } from "../engine/takes.ts";
import { mixed, zoned, ZONES, type Mix, type Zone } from "../engine/zones.ts";
import { SolidsView } from "../kit/view/solids.ts";
import { Desk, Superseded } from "../kit/work/desk.ts";
import { browserStore } from "../kit/work/database.ts";
import { OpenWork } from "../kit/work/open.ts";
import { keep, kept } from "../kit/work/store.ts";
import { messageOf } from "../kit/work/message.ts";
import { bed, BED_LIMITS, changeBed, choosePrinter, printer } from "./bed.ts";
import { arranged, VIEWS, type View } from "./arranged.ts";
import { Figures, type FigureKey } from "./figures.ts";
import { gallery } from "./gallery.ts";
import { changeLanguage, language, t } from "./lang.ts";
import * as names from "./names.ts";
import { Tiles } from "./tiles.ts";
import { outlineEditor } from "./outline.ts";
import type { Answers, Request, Shaped } from "./worker.ts";
import EngineWorker from "./worker.ts?worker&inline";
import ownLicense from "../LICENSE?raw";
import manifoldLicense from "../node_modules/manifold-3d/LICENSE?raw";

setDirection(language);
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
const busy = page.busyLine(box("working"), { after: 1000 });
const desk = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
/** Beside the first, so that pictures of the catalogue never keep a pot waiting. */
const painter = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
/** For the pictures of what can be chosen. */
const looker = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
const writer = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
const rows = new Rows((name) => t("Help: {0}", name));

/** Runs what a button asks for and says what went wrong. */
function act(work: () => Promise<void>): void {
  work().catch((e: unknown) => {
    if (!(e instanceof Superseded)) toast(t(messageOf(e)));
  });
}

let viewer: SolidsView | undefined;
try {
  viewer = new SolidsView(byId("view", HTMLCanvasElement), { turn: -0.35, tilt: 0.42 });
  viewer.measure = (mm) => `${Number(mm.toFixed(1))}\u00a0mm`;
} catch (e) {
  toast(t(messageOf(e)));
}
/** The longer side of a picture as a design keeps it, in pixels. */
const SIDE = 600;
/** What a first visit begins with. */
const first = CATALOGUE.find((s) => s.name === "Soft Serve")?.design ?? toDesign({});
const state = await OpenWork.start<Design>({
  store: browserStore("Potzblitz"),
  key: "design",
  earlier: "Potzblitz.design",
  first: () => first,
  pack: (design) => design,
  unpack: toDesign,
  fit: toDesign,
  steps: 100,
  together: 1000,
  quiet: 0,
  lost: () => {
    toast(t("The browser cannot keep your work for the next visit. Use “Save”."));
  },
  changed: () => {
    show();
  },
});
let built: Shaped | undefined;
/** What files are called. */
const ownName = () => `Potzblitz ${state.now.style || "pot"}`;
const fileName = () => state.now.name.replace(/[\\/:*?"<>|]/g, "").trim() || ownName();

const save = () => {
  saveJson(`${fileName()}.json`, toFile(state.now));
};
const openDesign = async (file: File) => {
  await state.open(fromFile(await openJson(file)));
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
    const what = await keptPicture(file, SIDE);
    state.change({ picture: { ...state.now.picture, what } });
  });
});

/** Another look: what the pot is for and how it is printed stays as it was chosen. */
const wear = (design: Design) => {
  const { name, water, reservoir, overflow, use, wall, floor, solid, picture, text } = state.now;
  const { tubes, tubeWidth, legs, legCount, legHeight, filaments, wears } = state.now;
  const { rimZone, footZone, zoneEdge, zoneWaves, stripes, stripesInTurn } = state.now;
  const { stripeCount, stripeRows, stripeWide, stripeTurns } = state.now;
  const dressed = {
    ...design,
    ...{ name, water, reservoir, overflow, use, wall, floor, solid, picture, text },
    ...{ tubes, tubeWidth, legs, legCount, legHeight, filaments, wears },
    ...{ rimZone, footZone, zoneEdge, zoneWaves, stripes, stripesInTurn },
    ...{ stripeCount, stripeRows, stripeWide, stripeTurns },
  };
  act(() => state.open(dressed));
  toast(t("Done. Undo brings your design back."));
};
const designs = gallery({
  chosen: () => state.now.style,
  choose: ({ design }) => {
    wear(design);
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
    state.change(part);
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
const printers = printerList(t, (name) => {
  choosePrinter(name);
  show();
});
const side = (key: "bedWidth" | "bedDepth", label: string) =>
  rows.number(
    label,
    () => bed()[key],
    (v) => {
      changeBed({ [key]: v });
      show();
    },
    { min: BED_LIMITS[0], max: BED_LIMITS[1], step: 1, far: 420, unit: "mm" },
  );
const printing = h(
  "div",
  { class: "rows" },
  rows.follows(
    h("div", { class: "row" }, h("label", { for: "printer" }, t("Printer")), printers),
    () => {
      printers.value = printer();
    },
  ),
  side("bedWidth", t("Print bed width")),
  side("bedDepth", t("Print bed depth")),
  priced.element,
);
/** Says which printer it is for, and leads to it in the menu. */
const toPrinter = button(
  "",
  () => {
    tools.openMenu(true);
    printers.focus();
  },
  { id: "to-printer", "aria-haspopup": "true" },
);
const tools = headTools(box("tools"), dress, {
  work: state,
  reset: () => {
    // The filaments are in the printer, whatever is designed.
    const { filaments } = state.now;
    act(() => state.open(toDesign({ ...first, filaments })));
    toast(t("Done. Undo brings your design back."));
  },
  open: { tip: t("Open design file…"), run: open },
  save: { tip: t("Keep the design as a file to open again"), run: save },
  language: { now: language, change: changeLanguage },
  theme: {
    storedAs: "Potzblitz.theme",
    shown: () => {
      viewer?.draw();
      designs.repaint();
      tiles.repaint();
    },
  },
  settings: [printing],
  more: [],
  about,
  say: toast,
});

/** Has a drawing of what it does shown while it is used. */
const drawn = (key: FigureKey, row: HTMLElement): HTMLElement => {
  row.dataset.key = key;
  return row;
};
const number = (key: NumberKey, label: string, o: Partial<NumberRow> = {}) =>
  drawn(
    key,
    rows.number(
      label,
      () => state.now[key],
      (v) => {
        state.change({ [key]: v });
      },
      { min: LIMITS[key][0], max: LIMITS[key][1], step: 1, ...o },
    ),
  );
type Choice = "morph" | "water" | "use" | "legs" | "stripes" | "zoneEdge";
const list = <K extends Choice>(
  key: K,
  label: string,
  all: Record<Design[K], string>,
  o: RowOptions = {},
) =>
  rows.list<Design[K]>(
    label,
    () => names.options(all),
    () => state.now[key],
    (v) => {
      state.change({ [key]: v });
    },
    o,
  );
const onOff = (
  key: "smooth" | "overflow" | "solid" | "stripesInTurn",
  label: string,
  o: RowOptions = {},
) =>
  rows.onOff(
    label,
    () => state.now[key],
    (v) => {
      state.change({ [key]: v });
    },
    o,
  );
/** Why a setting does nothing now. */
const unless = (works: (d: Design) => boolean, why: string) => ({
  blocked: () => (works(state.now) ? undefined : why),
});
/** A setting that is only there where a choice above it has a use for it. */
const only = (works: (d: Design) => boolean) => ({ when: () => works(state.now) });
const noHollow = t("In vase mode there is no hollow.");
const tubes = (d: Design) => d.water === "tubes" && !d.solid;
const standsOnLegs = (d: Design) => d.legs !== "none" && d.use === "stand";
const mm = (v: number) => `${Number(v.toFixed(1))} mm`;
const face = (d: Design) => ["none", "happy", "sleepy", "grumpy", "cat"].includes(d.texture);
const reservoir = (d: Design) => (d.water === "cup" || d.water === "cord") && !d.solid;
const hiddenTray = (d: Design) => d.water === "tray" && !d.solid;
const shaped = (d: Design) => d.section !== "round";
const patterned = (d: Design) => d.texture !== "none";
const opened = (d: Design) => d.open !== "none" && !d.solid && d.water !== "tubes";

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
  return rows.row(label, rows.follows(choice.element, choice.sync), options);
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
/** Spools that change their colour, to begin with. */
const readySpools = (i: number) =>
  h(
    "div",
    { class: "mixes", role: "group", "aria-label": t("Ready spools") },
    ...(Object.keys(SPOOLS) as (keyof typeof SPOOLS)[]).map((key) => {
      const { cycle, metres } = SPOOLS[key];
      const stripes = h("i", {
        class: "cycle",
        style: `background:linear-gradient(90deg,${cycle.join()})`,
      });
      const pick = button(names.SPOOL[key], () => {
        changeFilament(i, { cycle, metres, colour: cycle[0] });
      });
      pick.prepend(stripes);
      return pick;
    }),
  );
const filaments = filamentList({
  id: "filament",
  label: t("Filaments in the printer"),
  icons,
  t,
  all: () => state.now.filaments,
  change: changeFilament,
  add: () => {
    state.change({ filaments: [...state.now.filaments, plain(CREAM)] });
  },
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
  more: (i) => [readySpools(i)],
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
const mixes = (Object.keys(names.MIX) as Mix[]).map((mix) => ({
  mix,
  button: button(names.MIX[mix], () => {
    state.change(mixed(state.now, mix));
  }),
}));

const openAs = (name: string) => `Potzblitz.open.${name}`;
/** The settings of the picture or of the text. */
function markGroup(which: "picture" | "text"): HTMLDetailsElement {
  const set = (part: Partial<Mark>) => {
    state.change({ [which]: { ...state.now[which], ...part } });
  };
  const mark = () => state.now[which];
  const when = () => mark().what.trim() !== "";
  const number = (key: MarkNumber, label: string, o: Partial<NumberRow> = {}) =>
    drawn(
      `${which}.${key}`,
      rows.number(
        label,
        () => mark()[key],
        (v) => {
          set({ [key]: v });
        },
        { min: MARK_LIMITS[key][0], max: MARK_LIMITS[key][1], step: 1, when, ...o },
      ),
    );
  const own: HTMLElement[] = [];
  if (which === "picture") {
    const shown = h("img", { alt: t("Picture") });
    const remove = button(t("Remove"), () => {
      set({ what: "" });
    });
    const pick = button(t("Choose a picture…"), () => {
      act(async () => {
        const file = await openFile("image/*,.svg");
        if (file) set({ what: await keptPicture(file, SIDE) });
      });
    });
    own.push(
      rows.follows(h("div", { class: "picture" }, shown, pick, remove), () => {
        shown.hidden = remove.hidden = mark().what === "";
        if (!shown.hidden && shown.src !== mark().what) shown.src = mark().what;
      }),
      rows.list(
        t("Turn it into"),
        () => names.options(names.CONVERT),
        () => mark().convert,
        (convert) => {
          set({ convert });
        },
        { when },
      ),
      rows.list(
        t("Colours come from"),
        () => names.options(names.COLOUR_FROM),
        () => mark().colourFrom,
        (colourFrom) => {
          set({ colourFrom });
        },
        { when: () => when() && mark().convert === "colours" },
      ),
      number("colours", t("Number of colours"), {
        when: () => when() && mark().convert === "colours" && mark().colourFrom === "picture",
      }),
      rows.onOff(
        t("Swap dark and light"),
        () => mark().invert,
        (invert) => {
          set({ invert });
        },
        { when: () => when() && mark().convert !== "colours" },
      ),
    );
  } else {
    const input = h("input", { type: "text", maxlength: 200, autocomplete: "off" });
    input.addEventListener("change", () => {
      set({ what: input.value });
    });
    own.push(
      rows.row(
        t("Text"),
        rows.follows(input, () => {
          if (document.activeElement !== input || input.value.trim() === "")
            input.value = mark().what;
        }),
      ),
      rows.list(
        t("Font"),
        () => FONTS.map((f) => [f.value, t(f.label)] as const),
        () => mark().font,
        (font) => {
          set({ font });
        },
        { when },
      ),
    );
  }
  return group(
    { title: which === "picture" ? t("Picture") : t("Text"), storedAs: openAs(which), open: false },
    ...own,
    rows.list(
      t("Look"),
      () => names.options(names.LOOK),
      () => mark().look,
      (look) => {
        set({ look });
      },
      { when },
    ),
    wornBy(which, t("Filament")),
    number("size", t("Height"), { unit: "mm", far: 150 }),
    number("depth", t("Depth"), {
      unit: "mm",
      step: 0.1,
      far: 3,
      used: () => {
        const used = depthOf(state.now, mark());
        return used < mark().depth ? `${Number(used.toFixed(2))} mm` : undefined;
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
const settings = box("settings");
settings.setAttribute("aria-label", t("Settings"));
byId("view", HTMLCanvasElement).setAttribute(
  "aria-label",
  t(
    "3D view. Drag to turn, scroll to zoom, right-drag to move; arrow keys and plus and minus work too.",
  ),
);
const watering = group(
  { title: t("Watering"), storedAs: openAs("water"), open: true },
  list(
    "water",
    t("Water"),
    names.WATER,
    unless((d) => !d.solid, noHollow),
  ),
  number("reservoir", t("Water level"), {
    unit: "mm",
    far: 80,
    ...only((d) => reservoir(d) || hiddenTray(d)),
    used: () => {
      const deep = trayWater(state.now);
      return state.now.water === "tray" && deep !== state.now.reservoir ? mm(deep) : undefined;
    },
  }),
  onOff("overflow", t("Overflow hole"), only(reservoir)),
  number("tubes", t("Number of tubes"), only(tubes)),
  number("tubeWidth", t("Tube diameter"), { unit: "mm", step: 0.5, ...only(tubes) }),
);
const place = group(
  { title: t("Place"), storedAs: openAs("place"), open: true },
  list(
    "use",
    t("Place"),
    names.USE,
    unless((d) => !d.solid, noHollow),
  ),
  list(
    "legs",
    t("Legs"),
    names.LEGS,
    unless((d) => d.use === "stand" || d.solid, t("Only for a pot that stands.")),
  ),
  number("legCount", t("Number of legs"), only(standsOnLegs)),
  number("legHeight", t("Leg height"), { unit: "mm", far: 120, ...only(standsOnLegs) }),
);
const marks = { picture: markGroup("picture"), text: markGroup("text") };
const shape = group(
  { title: t("Shape"), storedAs: openAs("shape"), open: false },
  drawn("outline", rows.follows(outline.element, outline.show)),
  drawn("smooth", onOff("smooth", t("Curved outline"))),
  tiles.row("section", t("From above"), names.SECTION),
  number("sides", t("Corners"), {
    ...only((d) => !["round", "oval", "heart", "drop"].includes(d.section)),
  }),
  number("sharp", t("Strength"), {
    times: 100,
    unit: "%",
    ...only(shaped),
  }),
  drawn("morph", list("morph", t("Where"), names.MORPH, only(shaped))),
  number("twist", t("Twist"), { unit: "°" }),
);
const onPot = group(
  { title: t("Filaments on the pot"), storedAs: openAs("onPot"), open: true },
  rows.follows(h("div", { class: "mixes" }, ...mixes.map((m) => m.button)), () => {
    for (const { mix, button } of mixes) {
      const why = state.now.solid
        ? t("In vase mode the pot has one filament.")
        : mix === "pattern" && !patterned(state.now)
          ? t("There is no pattern.")
          : "";
      button.disabled = why !== "";
      button.title = why;
    }
  }),
  zoneIn("pattern", {
    missing: () => (patterned(state.now) ? undefined : t("There is no pattern.")),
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
    only((d) => edged(d) && d.zoneEdge !== "straight"),
  ),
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
);
settings.append(
  group(
    { title: t("Design"), storedAs: openAs("design"), open: true },
    rows.follows(designs.element, designs.show),
  ),
  group(
    { title: t("Size"), storedAs: openAs("size"), open: true },
    number("height", t("Height"), { unit: "mm", far: 300 }),
    number("diameter", t("Diameter"), { unit: "mm", far: 300 }),
    onOff("solid", t("Vase mode"), {
      help: t(
        "The file holds a full body. Turn on vase mode in the slicer, too: it prints only the outside, as one thin wall.",
      ),
    }),
    rows.follows(
      h("div", { class: "row" }, h("label", { for: "to-printer" }, t("Printer")), toPrinter),
      () => {
        toPrinter.textContent = printer() || `${bed().bedWidth} × ${bed().bedDepth}\u00a0mm`;
      },
    ),
  ),
  place,
  watering,
  group(
    { title: t("Filaments in the printer"), storedAs: openAs("filaments"), open: true },
    rows.follows(filaments.element, filaments.sync),
    ...(Object.keys(names.PART) as PartName[])
      .filter((part) => !(part in marks) && !ZONES.some((zone) => zone === part))
      .map((part) => wornBy(part, names.PART[part])),
  ),
  shape,
  group(
    { title: t("Rim"), storedAs: openAs("rim"), open: false },
    tiles.row("rim", t("Shape"), names.RIM),
    number("rimCount", t("Number"), {
      ...only((d) => !["flat", "slant", "ears"].includes(d.rim)),
    }),
    number("rimHeight", t("Height"), { unit: "mm", ...only((d) => d.rim !== "flat") }),
  ),
  group(
    { title: t("Pattern"), storedAs: openAs("pattern"), open: false },
    tiles.row("texture", t("Pattern"), names.TEXTURE),
    number("count", t("Number around"), {
      far: 60,
      ...only((d) => !face(d) && !["rings", "terraces"].includes(d.texture)),
    }),
    number("rows", t("Number upwards"), {
      far: 40,
      ...only((d) => !face(d) && !["ribs", "flutes", "pleats", "drape"].includes(d.texture)),
    }),
    number("depth", t("Depth"), {
      unit: "mm",
      step: 0.5,
      ...only(patterned),
    }),
    number("plain", t("Plain foot"), {
      times: 100,
      unit: "%",
      ...only(patterned),
    }),
    number("seed", t("Variant"), {
      far: 50,
      ...only((d) =>
        ["cracks", "pebbles", "facets", "bark", "hammered", "maze"].includes(d.texture),
      ),
    }),
  ),
  group(
    { title: t("Openings"), storedAs: openAs("open"), open: false },
    tiles.row(
      "open",
      t("Shape"),
      names.OPEN,
      unless((d) => !d.solid && d.water !== "tubes", t("A full pot has no openings.")),
    ),
    ...(
      [
        ["openCount", t("Number around"), {}],
        ["openRows", t("Number upwards"), {}],
        ["bar", t("Bars between them"), { unit: "mm", step: 0.1 }],
      ] as const
    ).map(([key, label, o]) =>
      number(key, label, {
        ...o,
        ...only(opened),
      }),
    ),
  ),
  group(
    { title: t("Grooves for filament"), storedAs: openAs("bands"), open: false },
    number("bands", t("Number"), {
      ...unless((d) => d.solid || d.wall >= GROOVED_WALL, t("The wall is too thin for grooves.")),
      used: () => {
        const n = grooves(state.now).length;
        return n < state.now.bands ? String(n) : undefined;
      },
    }),
    number("bandGap", t("Distance"), {
      unit: "mm",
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
  group(
    { title: t("Wall"), storedAs: openAs("wall"), open: false },
    number("wall", t("Wall thickness"), {
      unit: "mm",
      step: 0.1,
      ...unless((d) => !d.solid, noHollow),
    }),
    number("floor", t("Floor thickness"), {
      unit: "mm",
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
    its.open = true;
    its.scrollIntoView({ block: "start", behavior: "smooth" });
  };
}

// Opening a group shows its pictures.
settings.addEventListener("toggle", drawTiles, true);

const formats = h(
  "select",
  { "aria-label": t("File format"), title: t("File format") },
  ...FORMATS.map((f) => h("option", { value: f }, f.toUpperCase())),
);
/** What the parts are saved as, and how they are looked at. */
let format = FORMATS.find((f) => f === kept("Potzblitz.format")) ?? FORMATS[0];
formats.value = format;
formats.addEventListener("change", () => {
  format = formats.value as Format;
  keep("Potzblitz.format", format);
});
const save3d = button(
  t("Export"),
  () => {
    act(async () => {
      const done = busy(() => t("Building the parts…"));
      save3d.disabled = true;
      try {
        const design = state.now;
        const name = fileName();
        const file = await writer.ask({ do: "save", design, name, format, bed: bed() });
        saveFile(file);
      } finally {
        save3d.disabled = false;
        done();
      }
    });
  },
  { class: "main" },
);
const workName = h("input", {
  type: "text",
  id: "name",
  dir: "auto",
  maxlength: 60,
  autocomplete: "off",
  spellcheck: false,
  "aria-label": t("File name"),
  title: t("File name"),
});
workName.addEventListener("input", () => {
  state.change({ name: workName.value });
});
document.querySelector(".export")?.append(workName, formats, save3d);

/** How often the filament is changed, and what that takes where it is much. */
function swapped(times: number): string {
  const hours = Math.round((times * CHANGE.minutes) / 60);
  return hours < 1
    ? t("Filament changes with one nozzle: about {0}", times)
    : t(
        "Filament changes with one nozzle: about {0}, for {1} g and {2} h more",
        times,
        Number((times * CHANGE.grams).toPrecision(2)),
        hours,
      );
}
/** Litres from one on, else ml. */
const amount = (ml: number) =>
  ml >= 1000 ? `${Number((ml / 1000).toFixed(1))}\u00a0l` : `${Math.round(ml / 5) * 5}\u00a0ml`;
function describe({ parts, holds, water, steep, problems, taken }: Shaped): void {
  const [pot] = parts;
  const laid = laidOut(parts, bed());
  const { layout } = laid;
  const { of } = worn(parts, state.now);
  const onBed = partsOnBeds(parts, laid).map((bed) =>
    bed.flatMap((i) => {
      const part = parts[i];
      return part ? [{ ...part, filament: of[i] ?? 0 }] : [];
    }),
  );
  const swaps = Number(changes(onBed, LAYER).toPrecision(2));
  const size = pot ? `${pot.size.map((v) => Number(v.toFixed(1))).join(" × ")}\u00a0mm` : "";
  const others = [
    ...new Set(
      parts.filter((p) => !ZONES.some((zone) => zone === p.name)).map((p) => names.PART[p.name]),
    ),
  ];
  box("facts").replaceChildren(
    h(
      "span",
      {},
      [
        size,
        ...(holds > 0 ? [t("holds {0}", amount(holds))] : []),
        ...(water > 0 ? [t("reservoir {0}", amount(water))] : []),
      ].join(" · "),
    ),
    ...(others.length > 1
      ? [h("span", {}, [others.join(", "), onBeds(layout.plates, t)].filter(Boolean).join(" · "))]
      : []),
    h("span", { id: "taken" }, takenText(estimated(taken, layout.plates), price, t)),
    ...(swaps < 1 ? [] : [h("span", { id: "swaps" }, swapped(swaps))]),
    ...(layout.tooLarge.length === 0
      ? []
      : [
          h(
            "span",
            { class: "warning" },
            t(
              "A part is larger than your print bed. Make it smaller, or choose another printer in the menu.",
            ),
          ),
        ]),
    ...problems.map((p) => h("span", { class: "warning" }, t(p))),
    ...(steep > STEEP
      ? [h("span", { class: "warning" }, t("Some places lean out far and may need supports."))]
      : []),
  );
}

/** How often it was asked to show something. */
let asked = 0;
/** What was built last, without the name, which changes nothing of it. */
let shownFor = "";
let view: View = VIEWS.find((v) => v === kept("Potzblitz.view")) ?? VIEWS[0];
/** Whether the front half is taken away, to look inside. */
let isCut = false;
const cutter = button(
  t("Cut open"),
  () => {
    isCut = !isCut;
    // The cut faces the front.
    if (isCut) viewer?.look("home");
    cutOpen();
  },
  { id: "cut" },
);
function cutOpen(): void {
  const why =
    view === "parts"
      ? t("On the print bed nothing is cut open.")
      : state.now.solid
        ? t("In vase mode there is no hollow.")
        : undefined;
  cutter.disabled = why !== undefined;
  cutter.title = why ?? t("Takes the front half away, to look inside");
  cutter.setAttribute("aria-pressed", String(isCut && !why));
  if (viewer) viewer.cut = isCut && !why ? [0, -1, 0, 0] : undefined;
}
const look = () => {
  if (!built || !viewer) return;
  const { solids, beds } = arranged(built.parts, view, bed(), state.now);
  viewer.show(solids, {
    square: 10,
    layer: LAYER,
    beds,
    // On a bed those of all together say nothing.
    measured: view === "parts" ? "first" : "all",
  });
  cutOpen();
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
box("model").append(
  h("div", { id: "views" }, views, cutter),
  lookButtons(dress, {
    canvas: box("view"),
    keys: "digits",
    look: (from) => viewer?.look(from),
    plain: {
      storedAs: "Potzblitz.plain",
      show: (plain) => {
        if (viewer) viewer.plain = plain;
      },
    },
  }).element,
);

const still = page.steady(settings);
function show(): void {
  still(() => {
    rows.sync(settings);
  });
  rows.sync(printing);
  tools.sync();
  inset.show();
  document.title = state.now.name.trim() ? `${state.now.name.trim()} – Potzblitz` : "Potzblitz";
  if (workName.value !== state.now.name) workName.value = state.now.name;
  workName.placeholder = ownName();
  const wanted = JSON.stringify({ ...state.now, name: "", bed: bed() });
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
    const done = busy(() => t("Building the parts…"));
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
