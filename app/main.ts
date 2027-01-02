// The page: settings on the left, the solid in 3D, and its file.
import type { PartName } from "../engine/build.ts";
import appIcon from "./public/icon.svg?inline";
import aboutPicture from "../docs/media/about.png?inline";
import { alone, grouped, watering as wateringAround, type Alone } from "../engine/group.ts";
import { AIR, hintsOf, type Hint } from "../engine/lamp.ts";
import { lightNeeds, named as designNamed, withLight } from "../engine/lamps.ts";
import {
  arched,
  DEFAULTS,
  FACES,
  LIMITS,
  notched,
  RESTS,
  bordered,
  hasReservoir,
  hiddenTray,
  lined,
  moated,
  onLegs,
  onStump,
  onTubes,
  opened,
  patterned,
  settled,
  toDesign,
  TURNED,
  wraps,
  wrapTray,
  coverable,
  type Design,
  type NumberKey,
} from "../engine/design.ts";
import {
  AS_POT,
  plain,
  MOST_FILAMENTS,
  TERRACOTTA,
  usualOn,
  WEARS,
  worn,
} from "../engine/filaments.ts";
import { cordsBelow } from "../engine/holes.ts";
import {
  ends,
  FORMATS,
  inPlace,
  laidOut,
  onBeds as partsOnBeds,
  type Format,
} from "../engine/files.ts";
import { carries } from "../engine/strength.ts";
import { STEEP, surprise } from "../engine/surprise.ts";
import { TIPSY } from "../engine/tipping.ts";
import { flush, standsOut, straight } from "../engine/surface.ts";
import { CHANCE, faceted, ROUND, UPRIGHT } from "../engine/textures.ts";
import { armOf, armsOf, LOWER } from "../engine/arms.ts";
import { PROGRAM } from "../engine/program.ts";
import { moatFits, moatHigh } from "../engine/moat.ts";
import { GROOVED_WALL, grooves, trayWater, wrapFlare, wrapHigh } from "../engine/extras.ts";
import { segments } from "../kit/ui/controls.ts";
import { aboutBox } from "../kit/ui/about.ts";
import { brand } from "../kit/ui/brand.ts";
import { exportArea, tooLarge } from "../kit/ui/export.ts";
import { fitTestRow } from "../kit/ui/fittest.ts";
import { byId, byTag, h } from "../kit/ui/dom.ts";
import {
  fileName as asFile,
  openable,
  openFile,
  openJson,
  saveFile,
  saveJson,
  tellLost,
} from "../kit/ui/files.ts";
import { setDirection } from "../kit/ui/lang.ts";
import * as page from "../kit/ui/page.ts";
import {
  MARK_LIMITS,
  depthOf,
  hasOwn,
  isRaised,
  lookOf,
  placed,
  steady,
  type Mark,
  type MarkNumber,
} from "../engine/marks.ts";
import { FONT_LICENSES } from "../kit/print/font-licenses.ts";
import { FONTS } from "../kit/print/text.ts";
import { keptPicture } from "../kit/ui/pictures.ts";
import { reveal } from "../kit/ui/reveal.ts";
import { group, Rows, type NumberRow, type RowOptions } from "../kit/ui/rows.ts";
import { changesFact, ownPrice, sizeText, takenText } from "../kit/ui/filament.ts";
import { filamentActions, filamentList } from "../kit/ui/filaments.ts";
import { Inset } from "../kit/ui/inset.ts";
import { foldable } from "../kit/ui/fold.ts";
import { pictureRows, markLook } from "../kit/ui/marks.ts";
import { printerRows } from "../kit/ui/printer.ts";
import { followed, inOne, newIn, touched } from "../kit/work/filaments.ts";
import { headTools, lookButtons } from "../kit/ui/tools.ts";
import { estimated, LAYER, LINE } from "../engine/takes.ts";
import { filamentChanges, materialOf } from "../kit/print/estimate.ts";
import { ledNote } from "../kit/print/film.ts";
import { roughVolume } from "../kit/print/lengths.ts";
import { plainPot, wearing } from "../engine/uses.ts";
import { mixed, zoned, ZONES, type Mix, type Zone } from "../engine/zones.ts";
import { SolidsView } from "../kit/view/solids.ts";
import { Desk } from "../kit/work/desk.ts";
import { browserStore } from "../kit/work/database.ts";
import { OpenWork } from "../kit/work/open.ts";
import { keep, kept } from "../kit/work/store.ts";
import { messageOf } from "../kit/work/message.ts";
import { UserBed } from "../kit/work/bed.ts";
import { same } from "../kit/work/saved.ts";
import { arranged, isPotAlone, VIEWS, type View } from "./arranged.ts";
import { designFile } from "./design-file.ts";
import { drawingEditor } from "./drawn.ts";
import { Figures, type FigureKey } from "./figures.ts";
import { gallery } from "./gallery.ts";
import { icons } from "./icons.ts";
import { changeLanguage, language, t } from "./lang.ts";
import { exactly, long, onUnit, ownUnit, sizes, unit } from "./length.ts";
import * as names from "./names.ts";
import { passes } from "./shines.ts";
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
const dress = { icons, t };
const toast = page.announcer(box("toast"), 6000);
const busy = page.progress(box("working"));
const desk = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
/** Beside the first, so that pictures of the catalogue never keep a pot waiting. */
const painter = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
/** For the pictures of what can be chosen. */
const looker = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "newest" });
const writer = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
const rows = new Rows({ t });

const act = page.runner(t, toast);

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
const first = designNamed("Pinstripe", false) ?? toDesign({});
const THEME = "Potsblitz.theme";
const isDark = () => page.isDark(THEME);
const state = await OpenWork.start<Design>({
  store: browserStore("Potsblitz"),
  key: "design",
  earlier: undefined,
  first: () => ({ ...first, filaments: usualOn(isDark(), false) }),
  pack: file.write,
  unpack: (kept) => file.read(kept).design,
  fit: toDesign,
  steps: 100,
  quiet: 0,
  lost: () => {
    toast(t("The browser cannot keep your work for the next visit. Use “Save”."), "lasting");
  },
  changed: (before, by) => {
    // Somebody has said how the pattern lies.
    const { inlaid, wears } = state.now;
    if (by === "open" || before.inlaid !== inlaid || before.wears.pattern !== wears.pattern)
      lent = undefined;
    // What it says is about what was there before.
    if (by !== "amend") toast.clear();
    if (by === "undo" || by === "redo") follow();
    show();
  },
  touched: (before, after) => touched(wearing, before, after),
  // Until 1.0 it was not kept whether somebody has touched them.
  wasUntouched: ({ filaments, wears }) =>
    wears.pot === 0 &&
    [usualOn(true, false), usualOn(false, false)].some((one) => same(one, filaments)),
});
/** The filaments that a pot begins with on this page, or a lamp. */
const usual = (light = state.now.light) => usualOn(isDark(), light);
/** Filaments that nobody has touched go with the page; all others stay, as those of a file do. */
const withUsual = (design: Design): Design | undefined =>
  followed(wearing, design, {
    each: (design, to) => to({ of: design, untouched: state.untouched }),
    usual: usual(design.light),
  });
const follow = () => {
  const next = withUsual(state.now);
  if (next) state.amend(next);
};
/** Puts a light inside, or takes it out. All that it rules out is kept for when it is out again. */
const lightUp = (light: boolean) => {
  const next = withLight(state.now, light);
  state.change(withUsual(next) ?? next, "", state.untouched);
  // Said once: a line below the switch would move all the rest when "Turned over" is used.
  if (next.light && next.lightTurned) toast(t("It stands on what was the rim."));
};
let built: Shaped | undefined;
/** What files are called. */
const ownName = () => state.now.style || (state.now.light ? t("Lamp") : t("Pot"));
const fileName = () => asFile(state.now.name, ownName());

const save = () => {
  saveJson(`${fileName()}.json`, file.write(state.now));
};
const openDesign = async (from: File) => {
  const { design, lost } = file.read(await openJson(from));
  await state.open(design);
  tellLost(lost, t, toast);
};
/** What can be opened, for the button and for what is dropped or pasted. */
const kinds = openable(
  { design: { endings: [".json"] }, picture: { endings: "pictures" } },
  new Error("Only designs and pictures can be opened here."),
);
const openAny = async (file: File) => {
  if (kinds.kindOf(file) === "design") await openDesign(file);
  else putOn("picture", await keptPicture(file, SIDE));
};
const open = () => {
  act(async () => {
    const file = await openFile(kinds.accept());
    if (file) await openAny(file);
  });
};
document.body.dataset.drop = t("Drop a design or a picture");
page.acceptFiles((file) => {
  act(() => openAny(file));
});

/** The pot as the last design left it. */
let lastWorn = "";
/** The light that the last design by chance was made for: it has no name to look that up by. */
let rolled: Partial<Design> = {};
/** What the design of now brought with it. */
const broughtBy = () => ({ ...asChosen(), ...(state.now.style === "" && rolled) });
/** Another look: what the pot is for and how it is printed stays as it was chosen. */
const wear = (design: Design, then = (d: Design) => d) => {
  const now = JSON.stringify({ ...state.now, name: "" });
  const was = broughtBy();
  const put = (next: Design) => dressed(state.now, was, next, usual(), state.untouched);
  const { design: next, untouched } = put(design);
  // One of the designs as it is can be chosen again; only work of one's own is worth a word.
  const asBefore = now === lastWorn || now === JSON.stringify({ ...put(was).design, name: "" });
  act(async () => {
    await state.open(then(next), "", untouched);
    if (design.style === "") rolled = lightNeeds(design);
    lastWorn = JSON.stringify({ ...state.now, name: "" });
    if (!asBefore) toast(t("Done. Undo brings your design back."));
  });
};
const designs = gallery({
  act,
  light: () => state.now.light,
  chosen: () => state.now.style,
  choose: ({ design, kind }) => {
    wear(design);
    // A face is on the front.
    if (kind === "faces") viewer?.look("front");
  },
  beside: icons.does("dice", t("Surprise me"), () => {
    const next = surprise(Math.random, state.now.light);
    if (bed.several) {
      wear(next);
      return;
    }
    // A picture and a text keep what the user gave them.
    const { picture, text } = next.wears;
    const one = inOne(wearing, next);
    wear({ ...one, wears: { ...one.wears, picture, text } }, plainPot);
  }),
  thumbs: (light, which) => painter.ask({ do: "thumbs", light, which }),
});

/** The filament that an empty drawing was given, and how the pattern before it lay. */
let lent: { to: number; inlaid: boolean } | undefined;
const tiles = new Tiles({
  rows,
  now: () => state.now,
  put: (part) => {
    // An empty tile begins large enough to draw on.
    const { texture, drawing, wears, inlaid } = state.now;
    const begins = part.texture === "drawn" && drawing.length === 0;
    if (!begins) {
      // Nothing was drawn: the next pattern is as it would have been before.
      const back =
        part.texture !== undefined &&
        texture === "drawn" &&
        drawing.length === 0 &&
        lent !== undefined &&
        wears.pattern === lent.to;
      state.change(
        back
          ? { ...part, inlaid: lent?.inlaid ?? false, wears: { ...wears, pattern: AS_POT } }
          : part,
      );
      return;
    }
    // What one draws is put on the pot, as a picture is.
    const pattern = wears.pattern < 0 ? standingOut() : AS_POT;
    state.change({
      ...{ ...part, count: 8, rows: 3 },
      ...(pattern === AS_POT ? {} : { inlaid: false, wears: { ...wears, pattern } }),
    });
    lent = pattern === AS_POT ? undefined : { to: pattern, inlaid };
  },
  draw: (designs, how) => looker.ask({ do: "looks", designs, ...how }),
});
const drawTiles = () => {
  act(() => tiles.refresh());
};

const about = byId("about", HTMLDialogElement);
aboutBox(about, {
  ...{ t, name: PROGRAM, version: VERSION },
  picture: { src: aboutPicture, alt: t("Plant pots of several kinds, made with this program") },
  what: t(
    "Designs plant pots, vases and lamp shades for 3D printers. Everything is computed on this device; nothing is sent anywhere.",
  ),
  source: "https://github.com/Nusi42/Potsblitz",
  more: [],
  licence: ownLicense,
  kernel: manifoldLicense,
  fonts: FONT_LICENSES,
  others: [],
});
/** What 1 kg of filament costs belongs to the user, as the printer does. */
const price = ownPrice("Potsblitz.price", {
  before: undefined,
  changed: () => {
    if (built) describe(built);
  },
});
/** The rows of the printer and its bed, in the menu. */
const bed = new UserBed({
  storedAs: "Potsblitz.bed",
  changer: "Potsblitz.changer",
  earlier: undefined,
  changed: () => {
    show();
  },
});
const printing = printerRows({
  ...{ t, bed, unit: ownUnit, ofDesign: () => undefined },
  price,
});
onUnit(() => {
  show();
  if (!built) return;
  look();
  describe(built);
});
/** Whether all of the page is there. */
let complete = false;
const tools = headTools(box("tools"), dress, {
  work: state,
  reset: {
    run: () => {
      // The settings go back, the filaments and the material among them; the menu stays.
      const fresh = toDesign({ ...first, filaments: usual(false) });
      if (state.untouched && JSON.stringify(fresh) === JSON.stringify(state.now)) {
        // A field may still show what was only begun.
        show();
        return false;
      }
      act(() => state.open(fresh, "", true));
      return true;
    },
  },
  open: { tip: t("Open design file or picture…"), run: open },
  save: { tip: t("Keep the design as a file to open again"), run: save },
  language: { now: language, change: changeLanguage },
  theme: {
    storedAs: THEME,
    shown: () => {
      // It also runs while the header is made, when the rest is not there to be changed.
      if (complete) follow();
      viewer?.draw();
      designs.repaint();
      tiles.repaint();
    },
  },
  welcome: {
    storedAs: "Potsblitz.welcome",
    needed: !bed.answered,
  },
  settings: [printing.element],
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

/** What the chosen design came with. */
const asChosen = () =>
  designNamed(state.now.style, state.now.light) ?? { ...DEFAULTS, light: state.now.light };
/** Has a closed group count a row that sets something else than the chosen design. */
const setting = (row: HTMLElement, value: (d: Design) => unknown): HTMLElement =>
  rows.counted(
    row,
    () => value(state.now),
    () => value(asChosen()),
  );
/** A group of settings; `name` is what its being open is kept under. */
const section = (title: string, name: string, open: boolean, ...own: HTMLElement[]) =>
  group({ title, storedAs: `Potsblitz.open.${name}`, open, changed: { rows, t } }, ...own);

/** The first choice for what need not have a filament of its own. */
const likePot = {
  label: t("As the rest"),
  icon: () => icons.icon("link"),
  colours: () => {
    const f = state.now.filaments[state.now.wears.pot];
    return f ? (f.cycle.length > 1 ? f.cycle : [f.colour]) : [];
  },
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
  "arches",
  "legCount",
  "armCount",
  "wrapWaves",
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
/** The pot as it is made: without what its form rules out, which is kept for another one. */
const now = () => settled(state.now);
/** The wall that a picture is on; of several arms, the first one. */
const walled = () => (now().form === "arms" ? armOf(now()) : now());
/** Why something is not there. */
const openAbove = (d: Design) => d.solid || d.form === "top";
const NOT_OPEN = t("Only for a pot that is open at the top.");
type Choice = "aroundWater" | "rest" | "water";
/** The pot is for plants. */
const noLight = () => !state.now.light;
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
      () => now()[key],
      (v) => {
        state.change({ [key]: v });
      },
      o,
    ),
    (d) => d[key],
  );
/** A choice of few, each as a small picture; the name of the chosen one stands below. */
const pictured = <
  K extends
    | "form"
    | "leaning"
    | "repeat"
    | "morph"
    | "use"
    | "legs"
    | "stripes"
    | "zoneEdge"
    | "wrapEdge"
    | "floatOf",
>(
  key: K,
  label: string,
  all: names.Names<Design[K]>,
  o: RowOptions = {},
  put = (v: Design[K]) => {
    state.change({ [key]: v });
  },
) =>
  setting(
    rows.choice<Design[K]>(
      label,
      names.options<Design[K]>(all).map(([value, name]) => {
        const icon = `${key}-${value}`;
        return { value, label: name, ...(icons.has(icon) && { inside: icons.icon(icon) }) };
      }),
      () => now()[key],
      put,
      o,
    ),
    (d) => d[key],
  );
const onOff = (
  key:
    | ("smooth" | "overflow" | "solid" | "stripesInTurn")
    | ("inlaid" | "patternBelow" | "leftwards")
    | ("openWithin" | "trayPattern" | "cover" | "hangStrong")
    | ("lightEven" | "lightTurned" | "notch"),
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
  blocked: () => (works(now()) ? undefined : why),
});
/** A setting that is only there where a choice above it has a use for it. */
const only = (works: (d: Design) => boolean) => ({ when: () => works(now()) });
const hangs = (d: Design) => d.use === "hang" && !d.solid;
const noHollow = t("In vase mode there is no hollow.");
const face = (d: Design) => d.texture === "none" || FACES.includes(d.texture);
const leans = (d: Design) => settled(d).leaning !== "none" && (d.solid || !straight(d));
const drawnOn = (d: Design) => d.texture === "drawn";
const repeats = (...all: Design["repeat"][]) => only((d) => drawnOn(d) && all.includes(d.repeat));
const shaped = (d: Design) => d.section !== "round";
const RESTS_NAMED = Object.fromEntries(RESTS.map((rest) => [rest, names.TEXTURE[rest]])) as Record<
  Design["rest"],
  string
>;
const byChance = (d: Design) =>
  CHANCE.includes(d.texture) || (bordered(d) && CHANCE.includes(d.rest));
/** Whether "Variant" is already among the settings of the pattern or the openings. */
const varied = (d: Design) => byChance(d) || (opened(d) && d.open === "cells");

/** Why no other pots can join this one. */
const ALONE: Record<Alone, string> = {
  vase: noHollow,
  place: t("Only pots that stand without legs can join."),
  leans: t("A pot that leans cannot join others."),
  open: t("Pots with openings cannot join."),
  cup: t("A pot with a cup at its foot cannot join others."),
  form: NOT_OPEN,
};

/** A row that chooses a filament by its colour. */
const filamentRow = (
  part: PartName,
  label: string,
  o: RowOptions & { asPot?: boolean; id?: string } = {},
): HTMLElement => {
  const { asPot, id = `wears-${part}`, ...options } = o;
  return setting(
    rows.filament(label, {
      ...options,
      id,
      all: () => state.now.filaments,
      none: asPot ? likePot : undefined,
      get: () => state.now.wears[part],
      put: (i) => {
        state.change({ wears: { ...state.now.wears, [part]: i } });
      },
    }),
    (d) => d.wears[part],
  );
};
/** Which filament a part is printed in, while there is such a part and a choice. */
const wornBy = (part: PartName, label: string, there = () => true, id = `wears-${part}`) =>
  filamentRow(part, label, {
    id,
    when: () =>
      there() &&
      state.now.filaments.length > 1 &&
      built?.parts.some((p) => p.name === part && p.colour === undefined) === true,
  });
/** What the list of filaments does to the design. */
const filamentsDo = filamentActions({
  holder: wearing,
  now: () => state.now,
  put: (d, tag, untouched) => {
    state.change(d, tag, untouched);
  },
  usual,
  made: plain,
});
const filaments = filamentList({
  id: "filament",
  label: t("Filaments in the printer"),
  icons,
  t,
  ...filamentsDo,
  say: toast,
  most: MOST_FILAMENTS,
  more: undefined,
  form: () => "",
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
    ? t("In vase mode there is only one filament.")
    : state.now.filaments.length < 2
      ? t("Add a second filament first.")
      : undefined;
const striped = (d: Design) => zoned(d, "stripes");
const edged = (d: Design) => zoned(d, "rim") || zoned(d, "foot");
const MIX_KEYS = Object.keys(names.MIX) as Mix[];
/** Why a mix does nothing for the pot of now. */
const noMix = (mix: Mix): string => {
  const one = oneFilament();
  if (one !== undefined) return one;
  if (mix !== "pattern" && mix !== "flush") return "";
  if (!patterned(state.now)) return t("There is no pattern.");
  return mix === "flush" && faceted(state.now) ? t("Flat faces are the wall itself.") : "";
};

/** The filament for something new on the pot, so that it is seen on the wall and its pattern. */
const standingOut = (): number =>
  newIn(wearing, state.now, {
    several: bed.several && !state.now.solid,
    on: zoned(state.now, "pattern") ? [state.now.wears.pattern] : [],
  });
/** Puts a picture or a text on the pot. A new one is looked at once from the front, where it is. */
function putOn(which: "picture" | "text", what: string): void {
  const { wears, [which]: was } = state.now;
  const isNew = was.what.trim() === "" && what.trim() !== "";
  const own = isNew && isRaised(was.look) ? standingOut() : AS_POT;
  // In the opening there is no wall to put it on.
  const { form, windowAround, height } = now();
  const below = built?.window?.low;
  const inFront = isNew && form === "side" && Math.abs(windowAround) < 90 && was.around === 0;
  const lower = inFront &&
    below !== undefined && { up: below / 2 / height, size: Math.min(was.size, 0.7 * below) };
  const look = isNew && isRaised(was.look) ? lookOf(true, own !== AS_POT) : was.look;
  state.change({
    [which]: { ...was, what, look, ...lower },
    ...(own === AS_POT ? {} : { wears: { ...wears, [which]: own } }),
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
    get: walled,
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
    const made = pictureRows({
      ...{ rows, t, act, side: SIDE },
      get: () => ({ ...mark(), picture: mark().what }),
      put: ({ picture, ...to }) => {
        if (picture) putOn("picture", picture);
        else set(picture === "" ? { what: "" } : to);
      },
      colours: { min: MARK_LIMITS.colours[0], max: MARK_LIMITS.colours[1] },
      filaments: () => steady(state.now).length,
      colourFrom: {
        get: () => mark().colourFrom,
        put: (colourFrom) => {
          set({ colourFrom });
        },
      },
    });
    const { picture, convert, colourFrom, colours, invert } = made;
    own.push(
      setting(picture, (d) => d[which].what),
      setting(convert, (d) => d[which].convert),
      ...(colourFrom ? [setting(colourFrom, (d) => d[which].colourFrom)] : []),
      setting(colours, (d) => d[which].colours),
      setting(invert, (d) => d[which].invert),
    );
  } else {
    const input = h("input", { type: "text", maxlength: 200, autocomplete: "off" });
    // A pot that is built meanwhile leaves alone what is being typed.
    let typing = false;
    const shown = () => {
      if (!typing) input.value = mark().what;
    };
    input.addEventListener("input", () => (typing = true));
    input.addEventListener("change", () => {
      typing = false;
      putOn("text", input.value);
      shown();
    });
    input.addEventListener("blur", () => {
      typing = false;
      shown();
    });
    own.push(
      rows.row(t("Text"), rows.follows(input, shown)),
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
  const lookRows = markLook({
    ...{ rows, t, id: `${which}-filament`, more: [] },
    all: () => state.now.filaments,
    object: likePot,
    get: () => ({
      look: isRaised(mark().look) ? "raised" : "engraved",
      filament: hasOwn(mark().look) ? state.now.wears[which] : AS_POT,
    }),
    put: (to) => {
      const { look } = mark();
      if ("look" in to) set({ look: lookOf(to.look === "raised", hasOwn(look)) });
      else
        state.change({
          [which]: { ...mark(), look: lookOf(isRaised(look), to.filament >= 0) },
          ...(to.filament >= 0 && { wears: { ...state.now.wears, [which]: to.filament } }),
        });
    },
    blocked: () =>
      which === "picture" && mark().convert === "colours"
        ? t("Each colour has its own filament.")
        : undefined,
    row: { when, help: t("Raised or engraved, it has the filaments of the wall it is on.") },
  });
  return section(
    which === "picture" ? t("Picture") : t("Text"),
    which,
    false,
    ...own,
    ...[
      (d: Design) => isRaised(d[which].look),
      (d: Design) => (hasOwn(d[which].look) ? d.wears[which] : AS_POT),
    ].flatMap((value, i) => {
      const row = lookRows[i];
      return row ? [setting(row, value)] : [];
    }),
    rows.follows(flat.element, flat.show),
    number("size", t("Size"), {
      length: unit,
      far: 150,
      used: () => {
        const flat = built?.flat[which];
        if (!flat) return undefined;
        const really = 2 * placed(walled(), mark(), flat.size).half;
        return really < mark().size - 0.5 ? long(Math.round(really)) : undefined;
      },
    }),
    number("depth", t("Depth"), {
      length: unit,
      step: 0.1,
      far: 3,
      used: () => {
        const used = depthOf(walled(), mark());
        return used < mark().depth ? exactly(used) : undefined;
      },
    }),
    number("up", t("Position in height"), { times: 100, unit: "%" }),
    number("around", t("Position around"), { unit: "°" }),
    number("times", t("Times around")),
  );
}
/** Whether it is made the other way up than its outline is kept. */
const isTurned = () => state.now.light && state.now.lightTurned;
const outline = outlineEditor({
  label: t("Outline"),
  get: now,
  put: (shown, tag) => {
    state.change({ outline: isTurned() ? shown.toReversed() : shown }, tag);
  },
});
const drawing = drawingEditor({
  get: () => state.now,
  // Each stroke is a step of its own, however soon the next one follows.
  put: (part) => {
    state.change(part, "");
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
const uneven = (d: Design) => wraps(d) && d.wrapEdge !== "straight";
/** Joined pots have trays that are cut like them, with a height only. */
const notJoined = {
  blocked: () => (grouped(now()) ? t("Not with pots that join.") : undefined),
};
/** But the height is used for the trays of joined pots. */
const coversAlone = { blocked: () => (wrapTray(now()) ? undefined : notJoined.blocked()) };
const floatRow = (when: (d: Design) => boolean) =>
  pictured("floatOf", t("Float"), names.FLOAT, {
    help: [
      t(
        "The stem rises and sinks with the water: an outlined drop means empty, a filled one full.",
      ),
      t(
        "To fill: put cork or closed-cell foam in from below, where it stays by itself. It swims even if water gets in, but is heavier. The lid is an extra that you can leave out.",
      ),
    ].join(" "),
    ...only(when),
    // The room for it.
    used: () =>
      state.now.floatOf !== "air" && built?.cork
        ? built.cork.map((mm) => long(Math.floor(mm * 10) / 10)).join(" × ")
        : undefined,
  });
const watering = section(
  t("Watering"),
  "water",
  true,
  setting(
    rows.list<Design["water"]>(
      t("Water"),
      () => names.options(names.WATER),
      // Under a roof what was chosen stays, and beside it stands what is used in its place.
      () => (now().form === "side" ? state.now.water : now().water),
      (water) => {
        state.change({ water });
      },
      {
        blocked: () =>
          state.now.solid ? noHollow : state.now.form === "arms" ? NOT_OPEN : undefined,
        used: () =>
          now().form === "side" && now().water !== state.now.water
            ? names.WATER[now().water]
            : undefined,
      },
    ),
    (d) => d.water,
  ),
  number("reservoir", t("Water level"), {
    length: unit,
    far: 80,
    ...only((d) => hasReservoir(d) || hiddenTray(d)),
    used: () => {
      const deep = trayWater(state.now);
      return state.now.water === "tray" && deep !== state.now.reservoir ? long(deep) : undefined;
    },
  }),
  onOff("overflow", t("Overflow hole"), only(hasReservoir)),
  floatRow(hasReservoir),
  onOff("cover", t("Wrap-around tray"), {
    help: t("For its looks, in a filament of its own. It catches what the overflow lets out."),
    ...only(coverable),
    ...notJoined,
  }),
  pictured("wrapEdge", t("Its edge"), names.WRAP_EDGE, { ...only(wraps), ...notJoined }),
  number("trayHigh", t("Height of the tray"), {
    ...{ times: 100, unit: "%" },
    ...only((d) => wraps(d) && !uneven(d)),
    ...coversAlone,
  }),
  number("wrapLow", t("Its lowest place"), {
    ...{ times: 100, unit: "%", ...only(uneven), ...notJoined },
    used: () => {
      const { low } = wrapHigh(now());
      return Math.abs(low - state.now.wrapLow * state.now.height) > 0.5
        ? long(Math.round(low))
        : undefined;
    },
  }),
  number("trayHigh", t("Rises by"), { times: 100, unit: "%", ...only(uneven), ...coversAlone }),
  number("wrapWaves", t("Number"), {
    ...only((d) => wraps(d) && ["waves", "zigzag"].includes(d.wrapEdge)),
    ...notJoined,
  }),
  number("wrapTurn", t("Position around"), {
    unit: "°",
    ...only(uneven),
    ...notJoined,
  }),
  number("wrapFlare", t("Wider at the top"), {
    ...{ length: unit, step: 0.5, ...only(wraps), ...notJoined },
    used: () => {
      const really = wrapFlare(now());
      return really < state.now.wrapFlare ? long(Math.round(really)) : undefined;
    },
  }),
  number("wrapThick", t("Wall thickness"), {
    length: unit,
    step: 0.1,
    ...only(wraps),
    ...notJoined,
  }),
  number("moatHigh", t("Height of the cup"), {
    ...{ times: 100, unit: "%", ...only(moated) },
    used: () => {
      if (!moatFits(state.now)) return undefined;
      const high = moatHigh(state.now);
      return Math.abs(high - state.now.moatHigh * state.now.height) > 0.05 ? long(high) : undefined;
    },
  }),
  number("tubes", t("Number of tubes"), only(onTubes)),
  number("tubeWidth", t("Tube diameter"), { length: unit, step: 0.5, ...only(onTubes) }),
);
const place = section(
  t("Place"),
  "place",
  true,
  pictured("use", t("Place"), names.USE, {
    blocked: () =>
      !state.now.solid
        ? openAbove(state.now)
          ? undefined
          : NOT_OPEN
        : state.now.use === "wall"
          ? t("In vase mode nothing holds it up. Its back stays flat.")
          : noHollow,
  }),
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
  pictured("legs", t("Legs"), names.LEGS, {
    blocked: () =>
      now().form === "arms"
        ? NOT_OPEN
        : now().use === "stand"
          ? undefined
          : t("Only for a pot that stands."),
  }),
  number(
    "legCount",
    t("Number of legs"),
    only((d) => onLegs(d) || onStump(d)),
  ),
  number("legHeight", t("Leg height"), {
    length: unit,
    far: 120,
    ...only((d) => onLegs(d) || onStump(d)),
  }),
  number("stumpUp", t("How far up it reaches"), { times: 100, unit: "%", ...only(onStump) }),
  number("stumpRough", t("Roughness"), { times: 100, unit: "%", ...only(onStump) }),
);
const marks = { picture: markGroup("picture"), text: markGroup("text") };
const shape = section(
  t("Shape"),
  "shape",
  false,
  setting(drawn("outline", rows.follows(outline.element, outline.show)), (d) => d.outline),
  drawn("smooth", onOff("smooth", t("Curved outline"))),
  setting(tiles.row("section", t("From above"), names.SECTION), (d) => d.section),
  number("sides", t("Corners"), {
    used: () => (state.now.section === "polygon" && state.now.sides < 3 ? "3" : undefined),
    ...only(
      (d) => !["round", "oval", "heart", "drop", "lens", "pebble", "box"].includes(d.section),
    ),
  }),
  number("sharp", t("Strength"), {
    times: 100,
    unit: "%",
    ...only(shaped),
  }),
  drawn(
    "morph",
    pictured("morph", t("Where"), names.MORPH, only(shaped), (shown) => {
      state.change({ morph: isTurned() ? TURNED[shown] : shown });
    }),
  ),
  number("twist", t("Twist"), { unit: "°" }),
  pictured("leaning", t("Posture"), names.LEANING, {
    blocked: () =>
      now().form === "arms"
        ? NOT_OPEN
        : now().form === "side"
          ? t("A roof closes it.")
          : straight(now()) && !state.now.solid
            ? state.now.light
              ? t("Only a lamp without openings can lean.")
              : t("Only a pot that stands, without openings, closed or with a saucer, can lean.")
            : undefined,
  }),
  number("lean", t("How far aside"), { times: 100, unit: "%", ...only(leans) }),
  number("leanTo", t("To which side"), { unit: "°", ...only(leans) }),
);
const onPot = section(
  t("Where each filament goes"),
  "onPot",
  true,
  tiles.buttons(
    MIX_KEYS.map((mix) => ({
      label: names.MIX[mix],
      of: (d) => ({ ...d, ...mixed(d, mix) }),
      why: () => noMix(mix),
      press: () => {
        lent = undefined;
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
  pictured("zoneEdge", t("Their edge"), names.EDGE, only(edged)),
  number(
    "zoneWaves",
    t("Number"),
    only((d) => edged(d) && !["straight", "slant"].includes(d.zoneEdge)),
  ),
  number("seed", t("Variant"), {
    far: 50,
    ...only((d) => edged(d) && d.zoneEdge === "drips" && !varied(d)),
  }),
  number("zoneTilt", t("Slant"), {
    times: 100,
    unit: "%",
    ...only((d) => edged(d) && d.zoneEdge === "slant"),
  }),
  pictured("stripes", t("Stripes"), names.STRIPES, { blocked: oneFilament }, (stripes) => {
    const { wears } = state.now;
    // In the filament of the pot they would not be seen.
    const other = wears.stripes === wears.pot || wears.stripes < 0;
    const own = other ? newIn(wearing, state.now, { several: true }) : wears.stripes;
    const begin = state.now.stripes === "none";
    state.change({ stripes, ...(begin ? { wears: { ...wears, stripes: own } } : {}) });
  }),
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
  number("stripeTurns", t("Turns around"), {
    step: 0.05,
    ...only((d) => striped(d) && ["upright", "checks"].includes(d.stripes)),
  }),
  number("stripeAround", t("Position around"), {
    unit: "°",
    ...only((d) => striped(d) && ["upright", "checks"].includes(d.stripes)),
  }),
);
/** Why a light makes no even wall where there is nothing to follow. */
const noRelief = () =>
  state.now.solid
    ? noHollow
    : !patterned(state.now)
      ? t("There is no pattern.")
      : flush(now()) && standsOut(now()) === 0
        ? t("The pattern lies flush in the wall.")
        : undefined;
const lamp = rows.shownWhen(
  section(
    t("Light"),
    "light",
    true,
    number("lightWall", t("Wall thickness"), {
      ...{ length: unit, step: 0.1 },
      blocked: () =>
        state.now.solid ? t("In vase mode the slicer makes one thin wall.") : undefined,
    }),
    onOff("lightEven", t("The inside follows the pattern"), {
      help: t(
        "The wall is equally thick everywhere, so a deep pattern is not dark in the light. Faces and stars show less then.",
      ),
      blocked: noRelief,
    }),
    onOff("lightTurned", t("Turned over"), {
      help: t("What was the rim stands on the table. A lamp needs room for the light at its foot."),
    }),
    number("lightWide", t("Width of your light"), {
      ...{ length: unit, far: 120 },
      help: t("The widest part of what you put inside. It is only used to check that it fits."),
    }),
    onOff("notch", t("Notch for the cable"), {
      blocked: () =>
        state.now.solid
          ? t("In vase mode the wall has no notch. Use a light with a battery.")
          : undefined,
    }),
    number("notchWide", t("Its width"), { length: unit, step: 0.5, ...only(notched) }),
    number("notchAround", t("Position around"), { unit: "°", ...only(notched) }),
  ),
  () => state.now.light,
);
/** The one choice that decides what all the others are for, so it is above them. */
const lightSwitch = rows.onOff(t("Light inside"), () => state.now.light, lightUp, {
  help: t("Makes a lamp shade of it, to put over a small LED light."),
});
lightSwitch.querySelector(".name")?.prepend(icons.icon("bulb"));
const inList = (all: readonly string[]) => all.reduce((a, b) => t("{0}, {1}", a, b));
const lightSays = h("p", { class: "hint", role: "status" });
const lightBox = h(
  "div",
  { id: "light-inside" },
  lightSwitch,
  rows.follows(lightSays, () => {
    const { light, form } = state.now;
    const away = [t("Place"), t("Watering"), t("Pots that join"), t("Wall")];
    if (form !== "top") away.push(t("Opening"));
    lightSays.textContent = light
      ? t("Open below, with a thin wall. Put away until you turn this off: {0}.", inList(away))
      : "";
  }),
);
const PART = { times: 100, unit: "%" };
const inWall = (d: Design) => d.form === "side";
const withArms = (d: Design) => d.form === "arms";
settings.append(
  lightBox,
  section(t("Design"), "design", true, rows.follows(designs.element, designs.show)),
  section(
    t("Size"),
    "size",
    true,
    number("height", t("Height"), {
      ...{ length: unit, far: 300 },
      used: () => {
        if (!withArms(now())) return undefined;
        const [high] = armsOf(now()).high;
        return high > state.now.height ? long(Math.ceil(high)) : undefined;
      },
    }),
    number("diameter", t("Diameter"), { length: unit, far: 300 }),
    onOff("solid", t("Vase mode"), {
      help: t(
        "The file holds a full body. Turn on vase mode in the slicer, too: it prints only the outside, as one thin wall.",
      ),
    }),
    pictured("form", t("Opening"), names.FORM, {
      when: noLight,
      ...unless((d) => !d.solid, noHollow),
    }),
    number("windowLow", t("Lower edge"), {
      ...PART,
      ...only(inWall),
      used: () => {
        const at = inWall(now()) ? built?.window : undefined;
        const { windowLow, height } = state.now;
        return at && Math.abs(at.low - windowLow * height) > 0.5
          ? long(Math.round(at.low))
          : undefined;
      },
    }),
    number("windowHigh", t("Height of the opening"), {
      ...{ ...PART, ...only(inWall) },
      used: () => {
        const at = built?.window;
        const { windowHigh, height } = state.now;
        if (!at || !inWall(now())) return undefined;
        const really = at.high - at.low;
        return Math.abs(really - windowHigh * height) > 0.5 ? long(Math.round(really)) : undefined;
      },
    }),
    number("windowWide", t("Width of the opening"), { ...PART, ...only(inWall) }),
    number("windowAround", t("Position around"), { unit: "°", ...only(inWall) }),
    number("armCount", t("Number of arms"), only(withArms)),
    number("armGap", t("Room between the arms"), { length: unit, far: 120, ...only(withArms) }),
    ...LOWER.map((key, i) =>
      number(key, t("Height of arm {0}", i + 2), {
        ...{ ...PART, ...only((d) => withArms(d) && d.armCount > i + 1) },
        used: () => {
          if (!withArms(now())) return undefined;
          const { high } = armsOf(now());
          const own = high[i + 1];
          if (own === undefined) return undefined;
          return own > state.now[key] * high[0] + 0.5 ? long(Math.round(own)) : undefined;
        },
      }),
    ),
  ),
  lamp,
  rows.shownWhen(place, noLight),
  rows.shownWhen(watering, noLight),
  shape,
  section(
    t("Rim"),
    "rim",
    false,
    setting(
      tiles.row(
        "rim",
        t("Shape"),
        names.RIM,
        unless((d) => d.form !== "side", t("A roof closes it.")),
      ),
      (d) => d.rim,
    ),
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
    pictured("repeat", t("Repeat"), names.REPEAT, only(drawnOn)),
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
    // Below what decides its shape.
    setting(
      rows.follows(drawing.element, () => {
        drawing.element.hidden = !drawnOn(state.now);
        drawing.show();
      }),
      (d) => d.drawing,
    ),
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
      blocked: () =>
        flush(now()) &&
        standsOut(now()) === 0 &&
        // It still shapes the tray, and how soft the border is.
        !(wraps(now()) && state.now.trayPattern) &&
        !bordered(state.now)
          ? t("The pattern lies flush in the wall.")
          : undefined,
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
      when: () => wraps(now()) && patterned(state.now),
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
        {
          blocked: () =>
            !openAbove(now())
              ? NOT_OPEN
              : state.now.solid
                ? t("In vase mode there are no openings.")
                : onTubes(now())
                  ? t("A full pot has no openings.")
                  : undefined,
        },
        (open) =>
          open === "arches" && now().use !== "stand" ? t("Only for a pot that stands.") : undefined,
      ),
      (d) => d.open,
    ),
    ...(
      [
        ["openCount", t("Number around"), {}],
        ["openRows", t("Number upwards"), {}],
        ["bar", t("Bars between them"), { length: unit, step: 0.1 }],
        ["openNarrow", t("Narrower towards the inside"), { times: 100, unit: "%" }],
        [
          "openSkin",
          t("Closed behind"),
          {
            ...{ times: 100, unit: "%" },
            used: () => (built?.skinless && state.now.openSkin > 0 ? "0\u00a0%" : undefined),
            help: t(
              "A skin closes them on the inside down to there. Below it they stay open, for air and water.",
            ),
          },
        ],
      ] as const
    ).map(([key, label, o]) =>
      number(key, label, {
        ...o,
        ...only((d) => opened(d) && d.open !== "arches"),
      }),
    ),
    number("arches", t("Number around"), only(arched)),
    number("archWide", t("Width"), { ...PART, ...only(arched) }),
    number("archDeep", t("How far down"), {
      ...{ ...PART, ...only(arched) },
      used: () => {
        const at = arched(now()) ? built?.window : undefined;
        const { archDeep, height } = state.now;
        return at && at.low > (1 - archDeep) * height + 0.5
          ? long(Math.round(height - at.low))
          : undefined;
      },
    }),
    number("innerUp", t("Inner pot above the rim"), { length: unit, far: 80, ...only(lined) }),
    number("seed", t("Variant"), {
      far: 50,
      ...only((d) => opened(d) && d.open === "cells" && !byChance(d)),
    }),
    onOff(
      "openWithin",
      t("Only where the pattern is"),
      only((d) => opened(d) && d.open !== "arches" && bordered(d)),
    ),
  ),
  rows.shownWhen(
    section(
      t("Pots that join"),
      "around",
      false,
      number("around", t("Pots around it"), {
        help: [
          t(
            "They slide together from above. Each is closed by itself, so nothing leaks between them, and together they can be larger than the print bed.",
          ),
          t("They are round, whatever shape the one in the middle has."),
        ].join(" "),
        blocked: () => {
          // What is left from before can be taken back to none.
          const why = state.now.around > 0 ? undefined : alone(state.now);
          return why && ALONE[why];
        },
        used: () => (state.now.around > 0 && alone(state.now) ? "0" : undefined),
      }),
      number("aroundWide", t("Their size"), { times: 100, unit: "%", ...only(grouped) }),
      number("aroundOut", t("How far out they stand"), { times: 100, unit: "%", ...only(grouped) }),
      list("aroundWater", t("Watering of the others"), names.AROUND_WATER, only(grouped)),
      // Where only they have a reservoir.
      floatRow((d) => grouped(d) && wateringAround(d) === "cord" && !hasReservoir(d)),
      number("aroundPlay", t("Clearance of the joints"), {
        length: unit,
        step: 0.05,
        ...only(grouped),
      }),
      rows.shownWhen(fitTestRow({ t, id: "fit-around", act, save: saveFitTest }), () =>
        grouped(state.now),
      ),
    ),
    noLight,
  ),
  section(
    t("Grooves for filament"),
    "bands",
    false,
    number("bands", t("Number"), {
      ...unless((d) => d.solid || d.wall >= GROOVED_WALL, t("The wall is too thin for grooves.")),
      used: () => {
        const n = grooves(now()).length;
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
  // Decides which parts there are, each with a filament.
  rows.shownWhen(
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
    noLight,
  ),
  section(
    t("Filaments in the printer"),
    "filaments",
    true,
    ...[true, false].map((light) =>
      setting(
        rows.material(
          () => state.now.material,
          (material) => {
            state.change({ material });
          },
          {
            when: () => state.now.light === light,
            ...(!light && {
              more: t(
                "How much the pot carries is a cautious estimate from data sheets, never tested. Prints differ a lot, and a load that stays weakens plastic over the months. Never hang it above people.",
              ),
            }),
          },
        ),
        (d) => d.material,
      ),
    ),
    rows.follows(filaments.element, filaments.sync),
    ...(Object.keys(names.PART) as PartName[])
      .filter((part) => !(part in marks) && !ZONES.some((zone) => zone === part))
      .flatMap((part) =>
        part === "pot"
          ? [true, false].map((light) =>
              wornBy(
                part,
                names.partOf(part, light),
                () => state.now.light === light,
                light ? "wears-shade" : undefined,
              ),
            )
          : [wornBy(part, names.PART[part])],
      ),
  ),
  onPot,
  marks.picture,
  marks.text,
  section(
    t("Printing"),
    "printing",
    false,
    rows.row(t("Printer"), rows.follows(toPrinter.element, toPrinter.sync)),
  ),
);

const figures = new Figures();
/** What the setting in use does, over the view. */
const inset = new Inset({
  panel: settings,
  view: box("stage"),
  content: (row, first) =>
    figures.of(
      row.dataset.key as FigureKey,
      row.dataset.key?.includes(".") ? walled() : now(),
      first,
      built?.flat ?? {},
    ),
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
    // The pot is nearly everything there is to see: it keeps its colour. So does what shines.
    const parts = name === "pot" || viewer?.light ? [] : [part];
    return name && { parts, title: names.partOf(name, state.now.light) };
  };
  viewer.choose = ({ part }) => {
    const name = built?.parts[part]?.name;
    const its = name && settingsOf(name);
    if (!its) return;
    reveal(its, { folding });
  };
}

// Opening a group shows its pictures.
settings.addEventListener("toggle", drawTiles, true);

const folding = foldable(byTag("main"), { t, part: "pot", share: () => 0.48 });
const files = exportArea(byTag("footer"), {
  t,
  formats: FORMATS.map((value) => ({ value, label: value.toUpperCase() })),
  storedAs: "Potsblitz.format",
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
    return written({ do: "save", design, name: fileName(), format, bed: bed.now() });
  },
  say: toast,
  first: folding.button,
});
/** Has a file made, and saves it. */
async function written<K extends "save" | "fit">(
  q: Extract<Request, { do: K }>,
): Promise<Answers[K]> {
  const done = busy(t("Building the parts…"));
  try {
    const file = await writer.ask(q);
    saveFile(file);
    return file;
  } finally {
    done();
  }
}
/** A small print for the clearance of the joints, in the format that is chosen for the pot. */
async function saveFitTest(): Promise<void> {
  const [design, format] = [state.now, files.format()];
  await written({ do: "fit", design, name: t("Fit test"), format, bed: bed.now() });
}

/** In the unit beside the lengths, and on one line with it. */
const amount = (ml: number) => roughVolume(1000 * ml, unit()).replaceAll(" ", "\u00a0");
/** How much room pots that join take, put together. */
function acrossAll(parts: Shaped["parts"]): [number, number] {
  const { low, high } = ends(parts.map((part) => ({ positions: inPlace(part) })));
  return [Math.round(high[0] - low[0]), Math.round(high[1] - low[1])];
}

/** So little of the light makes it hardly worth having. */
const HARDLY = 0.03;
/** What there is to know about a lamp: first the light, then what does not go well with it. */
function lampNotes(lamp: NonNullable<Shaped["lamp"]>): { text: string; wrong: boolean }[] {
  const d = now();
  const say = (hint: Hint): string => {
    switch (hint.what) {
      case "too wide":
        return t(
          "The light is {0} wide, but only {1} fit into the foot. Make the foot wider or choose a smaller light.",
          long(hint.wide),
          long(Math.max(0, Math.floor(hint.room))),
        );
      case "up to":
        return t(
          "A light up to {0} wide fits in here, with air around it. For a larger one make the foot wider.",
          long(hint.wide),
        );
      case "close":
        return t("The light comes close to the wall. Leave about {0} of air around it.", long(AIR));
      case "narrow top":
        return t("The opening at the top is small. Warm air needs a way out.");
      case "infill":
        return t(
          "Infill shows as a shadow in the light. Choose solid walls (100 % infill) in the slicer.",
        );
      case "even":
        return t(
          "In vase mode the wall is equally thick everywhere, so the pattern hardly shows in the light. Turn vase mode off to see it as a shadow.",
        );
      case "vase":
        return t("In the slicer, set the bottom layers to 0 as well: the foot has to be open.");
    }
  };
  const filament = d.filaments[d.wears.pot];
  const dark = filament && passes(filament, d.solid ? LINE : d.wall) < HARDLY;
  return [
    { text: t(...ledNote(materialOf(d.material))), wrong: false },
    ...hintsOf(d, lamp, state.now.lightWide !== broughtBy().lightWide).map((hint) => ({
      text: say(hint),
      wrong: hint.what === "too wide",
    })),
    ...(dark
      ? [
          {
            text: t(
              "Hardly any light gets through this filament. Choose a lighter or translucent one, or make the wall thinner.",
            ),
            wrong: false,
          },
        ]
      : []),
  ];
}

function describe(shaped: Shaped): void {
  const { parts, holds, water, steep, tips = Infinity, problems, taken } = shaped;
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
  const all = grouped(now()) ? acrossAll(parts) : undefined;
  const { material } = state.now;
  const takes = estimated(taken, layout.plates, materialOf(material));
  const load =
    shaped.strain === undefined
      ? undefined
      : carries(shaped.strain, material, {
          holds,
          // What stands in a cup hangs there, too.
          pot: takes.weight + (moated(now()) ? water : 0),
        });
  const kg = (v: number) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
  files.facts([
    sizeText(
      [
        size,
        ...(holds > 0 ? [t("holds {0}", amount(holds))] : []),
        ...(water > 0 ? [t("reservoir {0}", amount(water))] : []),
        ...(all ? [t("together {0}", sizes(all))] : []),
      ],
      laid.groups.length,
      layout.plates,
      t,
    ),
    takenText(takes, price.get(), t),
    changesFact(filamentChanges(onBed, LAYER), {
      several: bed.several,
      t,
      toOne: () => {
        filamentsDo.toOne();
        toast(t("Done. Undo brings your design back."));
      },
    }),
    load
      ? t(
          "Full of wet soil about {0} kg. In {1} likely safe up to {2} kg, may break from about {3} kg.",
          kg(load.full),
          materialOf(material),
          kg(load.safe),
          kg(load.breaks),
        )
      : "",
  ]);
  files.notes([
    ...(layout.tooLarge.length > 0 ? [tooLarge(t, tools.toPrinter)] : []),
    ...problems.map((p) => ({ text: names.lacking(p), wrong: true })),
    ...(shaped.letters ? [{ text: t(...shaped.letters), wrong: true }] : []),
    // What was chosen above takes them away: that is not to happen unseen.
    ...[now().around > 0 ? alone(state.now) : undefined].flatMap((why) =>
      why
        ? [{ text: `${ALONE[why]} ${t("Left out: {0}.", t("Pots that join"))}`, wrong: true }]
        : [],
    ),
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
    ...(tips < TIPSY
      ? [
          {
            text: t("It tips over easily. Make it lower or its foot wider, or let it lean less."),
            wrong: false,
          },
        ]
      : []),
    ...(steep > STEEP
      ? [{ text: t("Some places lean out far and may need supports."), wrong: false }]
      : []),
    ...(shaped.lamp ? lampNotes(shaped.lamp) : []),
  ]);
}

/** How often it was asked to show something. */
let asked = 0;
/** What was built last, without the name, which changes nothing of it. */
let shownFor = "";
/** The print bed it was shown on. */
let laidFor = "";
let view: View = VIEWS.find((v) => v === kept("Potsblitz.view")) ?? VIEWS[0];
/** Whether the light is on, where there is one and it can be seen. */
let lit = false;
/** How far what is shown was raised to stand on the ground. */
let raised = 0;
/** Turns the light in the view on or off, where it is now. */
const shine = () => {
  if (!viewer) return;
  const inside = lit ? built?.lamp : undefined;
  if (!inside) {
    viewer.light = undefined;
    return;
  }
  const [x, y, z] = inside.at;
  viewer.light = {
    from: [x, y, z + raised],
    // As far as the wall is from it, so that a large lamp is no darker than a small one.
    usual: 0.38 * state.now.diameter,
    ...(inside.wall !== undefined && { wall: inside.wall }),
  };
};
const look = () => {
  if (!built || !viewer) return;
  // A lamp has no view of the pot alone, which is not where its light is.
  const seen = built.lamp && view === "pot" ? "together" : view;
  const { solids, beds, first, ...placed } = arranged(built.parts, seen, bed.now(), state.now);
  viewer.show(
    solids,
    {
      square: SQUARE,
      layer: LAYER,
      beds,
      // On a bed those of all together say nothing.
      measured: view === "parts" ? first : "all",
    },
    // The pot alone is looked at from where one saw it with its parts, to compare.
    view === "parts" ? "bed" : "pot",
  );
  ({ raised } = placed);
  shine();
  looks.offerLight(built.lamp !== undefined);
  showViews();
};
/** Whether the pot alone would be the same view as all together. */
const nothingElse = () => built !== undefined && isPotAlone(built.parts);
const views = segments(
  { id: "view-of", label: t("View") },
  VIEWS.map((value) => ({
    value,
    label: names.VIEW[value],
    // A lamp is always alone.
    ...(value === "pot" && { when: noLight }),
    why: () => (value === "pot" && nothingElse() ? t("There is only the pot.") : undefined),
  })),
  (chosen: View) => {
    view = chosen;
    keep("Potsblitz.view", view);
    look();
  },
);
const showViews = () => {
  views.show(view === "pot" && nothingElse() ? "together" : view);
};
showViews();
const looks = lookButtons(dress, {
  canvas: box("view"),
  keys: "digits",
  look: (from) => viewer?.look(from),
  zoom: viewer && {
    closer: (times) => viewer?.closer(times),
    whole: () => viewer?.whole(),
  },
  plain: {
    storedAs: "Potsblitz.plain",
    show: (plain) => {
      if (viewer) viewer.plain = plain;
    },
    why: () => (lit ? t("Turn the light off to see this.") : undefined),
  },
  light: {
    storedAs: "Potsblitz.lit",
    first: true,
    show: (on) => {
      lit = on;
      shine();
    },
    why: () => {
      if (!viewer) return "";
      if (viewer.lightFault !== undefined) return t(viewer.lightFault);
      if (view === "parts") return t("On the print bed the light is off.");
      return viewer.cut ? t("Cut open it is shown without light.") : undefined;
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
// Until something is built, there is a light only if the design has one.
looks.offerLight(state.now.light);
/** How large the squares are that the pot stands on, in mm. */
const SQUARE = 10;
const scale = page.scaleLine(t, () => SQUARE, long);
onUnit(scale.sync);
box("model").append(h("div", { id: "views" }, views.element), looks.element, scale.element);

const still = page.steady(settings);
function show(): void {
  still(() => {
    rows.sync(settings);
  }, "pot");
  printing.sync();
  tools.sync();
  inset.show();
  named(state.now.name);
  files.sync();
  const wanted = JSON.stringify({ ...state.now, name: "" });
  const lies = JSON.stringify([bed.now(), bed.several]);
  const elsewhere = lies !== laidFor;
  laidFor = lies;
  if (wanted === shownFor) {
    // Another print bed changes only where the parts lie.
    if (elsewhere && built) {
      look();
      describe(built);
    }
    return;
  }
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
complete = true;
follow();
show();
designs.reveal();
designs.load();
if (import.meta.env.PROD) page.keepOffline();
