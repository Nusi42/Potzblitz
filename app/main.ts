// The page: settings on the left, the solid in 3D, and its file.
import type { Built } from "../engine/build.ts";
import { LIMITS, toDesign, type Design, type NumberKey } from "../engine/design.ts";
import { FORMATS, type Format } from "../engine/files.ts";
import { GROOVED_WALL, grooves, trayWater } from "../engine/extras.ts";
import { button, byId, h } from "../kit/ui/dom.ts";
import { openFile, saveFile } from "../kit/ui/files.ts";
import { iconSet } from "../kit/ui/icons.ts";
import { LANGUAGES, setDirection } from "../kit/ui/lang.ts";
import * as page from "../kit/ui/page.ts";
import { MARK_LIMITS, depthOf, type Mark, type MarkNumber } from "../engine/marks.ts";
import { FONT_LICENSES } from "../kit/print/font-licenses.ts";
import { FONTS } from "../kit/print/text.ts";
import { keptPicture } from "../kit/ui/pictures.ts";
import { group, Rows, type NumberRow } from "../kit/ui/rows.ts";
import { SolidsView } from "../kit/view/solids.ts";
import { Desk, Superseded } from "../kit/work/desk.ts";
import { messageOf } from "../kit/work/message.ts";
import { gallery } from "./gallery.ts";
import { changeLanguage, language, t } from "./lang.ts";
import * as names from "./names.ts";
import { outlineEditor } from "./outline.ts";
import { inARow } from "./row.ts";
import { State } from "./state.ts";
import type { Answers, Request } from "./worker.ts";
import EngineWorker from "./worker.ts?worker&inline";

setDirection(language);
const box = (id: string) => byId(id, HTMLElement);
const { icon, does } = iconSet({});
const toast = page.announcer(box("toast"), 5000);
const busy = page.busyLine(box("working"), { after: 1000 });
const desk = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "at once" });
/** Beside the first, so that pictures of the catalogue never keep a pot waiting. */
const painter = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "every" });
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
  viewer = new SolidsView(byId("view", HTMLCanvasElement), { turn: 0, tilt: 0.35 });
} catch (e) {
  toast(t(messageOf(e)));
}
/** The longer side of a picture as a design keeps it, in pixels. */
const SIDE = 600;
const state = new State(() => {
  show();
});

const save = () => {
  const bytes = new TextEncoder().encode(JSON.stringify(state.design, null, 2));
  saveFile({ name: "Potzblitz.json", bytes });
};
async function openDesign(file: File): Promise<void> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error("This file holds no design of this program.");
  }
  state.open(toDesign(raw));
}
const open = () => {
  act(async () => {
    const file = await openFile(".json");
    if (file) await openDesign(file);
  });
};
const undo = does("undo", t("Undo"), () => {
  state.undo();
});
const redo = does("redo", t("Redo"), () => {
  state.redo();
});
page.shortcuts({
  save,
  open,
  undo: () => {
    state.undo();
  },
  redo: () => {
    state.redo();
  },
});
document.body.dataset.drop = t("Drop a file here");
page.acceptFiles((file) => {
  act(async () => {
    if (!file.type.startsWith("image/")) return openDesign(file);
    const what = await keptPicture(file, SIDE);
    state.set({ picture: { ...state.design.picture, what } });
  });
});

const languages = h(
  "select",
  { id: "language", "aria-label": t("Language") },
  ...page.languageEntries(LANGUAGES),
);
languages.value = language;
languages.addEventListener("change", () => {
  changeLanguage(languages.value);
});

const designs = gallery({
  chosen: () => state.design.style,
  choose: ({ design }) => {
    // What it is for and how it is printed stays as it was chosen.
    const { water, reservoir, overflow, use, wall, floor, solid, picture, text } = state.design;
    const { tubes, tubeWidth, legs, legCount, legHeight } = state.design;
    state.open({
      ...design,
      ...{ water, reservoir, overflow, use, wall, floor, solid, picture, text },
      ...{ tubes, tubeWidth, legs, legCount, legHeight },
    });
  },
  thumbs: (from, to) => painter.ask({ do: "thumbs", from, to }),
});

const COLOURS = {
  auto: t("Colours: like the system"),
  light: t("Colours: light"),
  dark: t("Colours: dark"),
};
const theme = does("auto", COLOURS.auto, () => {
  state.theme = page.nextTheme(state.theme);
  follow(state.theme);
});
const follow = page.theming(state.theme, () => {
  const now = state.theme;
  theme.replaceChildren(icon(now));
  theme.title = COLOURS[now];
  theme.setAttribute("aria-label", COLOURS[now]);
  viewer?.draw();
  designs.repaint();
});

const about = byId("about", HTMLDialogElement);
about.append(
  h("h2", { id: "about-title" }, "Potzblitz"),
  h("p", {}, t("Version {0}", VERSION)),
  h("h3", {}, t("Licences of the fonts")),
  ...FONT_LICENSES.map(({ name, text }) =>
    h("details", {}, h("summary", { "data-name": name }, name), h("pre", {}, text)),
  ),
  button(t("Close"), () => {
    about.close();
  }),
);
document.querySelector(".tools")?.append(
  undo,
  redo,
  button(t("Open"), open),
  button(t("Save"), save),
  theme,
  h("span", { class: "language" }, icon("language"), languages),
  button(t("About"), () => {
    about.showModal();
  }),
);

const number = (key: NumberKey, label: string, o: Partial<NumberRow> = {}) =>
  rows.number(
    label,
    () => state.design[key],
    (v) => {
      state.set({ [key]: v });
    },
    { min: LIMITS[key][0], max: LIMITS[key][1], step: 1, ...o },
  );
type Choice = "section" | "morph" | "rim" | "texture" | "water" | "use" | "open" | "legs";
const list = <K extends Choice>(
  key: K,
  label: string,
  all: Record<Design[K], string>,
  blocked?: () => string | undefined,
) =>
  rows.list<Design[K]>(
    label,
    () => names.options(all),
    () => state.design[key],
    (v) => {
      state.set({ [key]: v });
    },
    blocked ? { blocked } : {},
  );
const onOff = (
  key: "smooth" | "overflow" | "solid",
  label: string,
  blocked?: () => string | undefined,
) =>
  rows.onOff(
    label,
    () => state.design[key],
    (v) => {
      state.set({ [key]: v });
    },
    blocked ? { blocked } : {},
  );
/** Why a setting does nothing now. */
const unless = (works: (d: Design) => boolean, why: string) => ({
  blocked: () => (works(state.design) ? undefined : why),
});
const noShape = t("The chosen shape does not use this.");
const noRim = t("The chosen rim does not use this.");
const noPattern = t("The chosen pattern does not use this.");
const noHollow = t("In vase mode there is no hollow.");
const noWater = t("Only for a reservoir.");
const noTubes = t("Only for glass tubes.");
const noLegs = t("Choose legs first.");
const noOpen = t("Choose openings first.");
const noBands = t("Choose a number of grooves first.");
const tubes = (d: Design) => d.water === "tubes" && !d.solid;
const standsOnLegs = (d: Design) => d.legs !== "none" && d.use === "stand";
const mm = (v: number) => `${Number(v.toFixed(1))} mm`;
const face = (d: Design) => ["none", "happy", "sleepy", "grumpy", "cat"].includes(d.texture);
const reservoir = (d: Design) => d.water === "cup" || d.water === "cord";

const kept = (name: string) => `Potzblitz.open.${name}`;
/** The settings of the picture or of the text. */
function markGroup(which: "picture" | "text"): HTMLElement {
  const set = (part: Partial<Mark>) => {
    state.set({ [which]: { ...state.design[which], ...part } });
  };
  const mark = () => state.design[which];
  const missing = {
    picture: t("Choose a picture first."),
    text: t("Write a text first."),
  }[which];
  const blocked = () => (mark().what.trim() === "" ? missing : undefined);
  const number = (key: MarkNumber, label: string, o: Partial<NumberRow> = {}) =>
    rows.number(
      label,
      () => mark()[key],
      (v) => {
        set({ [key]: v });
      },
      { min: MARK_LIMITS[key][0], max: MARK_LIMITS[key][1], step: 1, blocked, ...o },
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
        { blocked },
      ),
      number("colours", t("Number of colours"), {
        blocked: () =>
          blocked() ??
          (mark().convert === "colours" ? undefined : t("Only for a picture in colours.")),
      }),
      rows.onOff(
        t("Swap dark and light"),
        () => mark().invert,
        (invert) => {
          set({ invert });
        },
        {
          blocked: () =>
            blocked() ??
            (mark().convert === "colours" ? t("Not for a picture in colours.") : undefined),
        },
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
        { blocked },
      ),
    );
  }
  return group(
    { title: which === "picture" ? t("Picture") : t("Text"), storedAs: kept(which), open: false },
    ...own,
    rows.list(
      t("Look"),
      () => names.options(names.LOOK),
      () => mark().look,
      (look) => {
        set({ look });
      },
      { blocked },
    ),
    number("size", t("Height"), { unit: "mm", far: 150 }),
    number("depth", t("Depth"), {
      unit: "mm",
      step: 0.1,
      far: 3,
      used: () => {
        const used = depthOf(state.design, mark());
        return used < mark().depth ? `${Number(used.toFixed(2))} mm` : undefined;
      },
    }),
    number("up", t("Upwards"), { times: 100, unit: "%" }),
    number("around", t("Around"), { unit: "°" }),
    number("times", t("Times around")),
  );
}
const outline = outlineEditor({
  label: t("Outline"),
  get: () => state.design,
  put: (o) => {
    state.set({ outline: o });
  },
});
const settings = box("settings");
settings.setAttribute("aria-label", t("Settings"));
byId("view", HTMLCanvasElement).setAttribute("aria-label", t("Preview"));
settings.append(
  group(
    { title: t("Design"), storedAs: kept("design"), open: true },
    rows.follows(designs.element, designs.show),
  ),
  group(
    { title: t("Size"), storedAs: kept("size"), open: true },
    number("height", t("Height"), { unit: "mm", far: 300 }),
    number("diameter", t("Diameter"), { unit: "mm", far: 300 }),
  ),
  group(
    { title: t("Watering"), storedAs: kept("water"), open: true },
    onOff("solid", t("Vase mode, one wall drawn by the slicer")),
    list("use", t("Place"), names.USE, unless((d) => !d.solid, noHollow).blocked),
    list("water", t("Water"), names.WATER, unless((d) => !d.solid, noHollow).blocked),
    number("reservoir", t("Water level"), {
      unit: "mm",
      far: 80,
      ...unless((d) => (reservoir(d) || d.water === "tray") && !d.solid, noWater),
      used: () => {
        const deep = trayWater(state.design);
        return state.design.water === "tray" && deep !== state.design.reservoir
          ? mm(deep)
          : undefined;
      },
    }),
    onOff("overflow", t("Overflow hole"), unless((d) => reservoir(d) && !d.solid, noWater).blocked),
    number("tubes", t("Number of tubes"), unless(tubes, noTubes)),
    number("tubeWidth", t("Tube diameter"), { unit: "mm", step: 0.5, ...unless(tubes, noTubes) }),
    list(
      "legs",
      t("Legs"),
      names.LEGS,
      unless((d) => d.use === "stand" || d.solid, t("Only for a pot that stands.")).blocked,
    ),
    number("legCount", t("Number of legs"), unless(standsOnLegs, noLegs)),
    number("legHeight", t("Leg height"), { unit: "mm", far: 120, ...unless(standsOnLegs, noLegs) }),
  ),
  group(
    { title: t("Shape"), storedAs: kept("shape"), open: false },
    rows.follows(outline.element, outline.show),
    onOff("smooth", t("Curved outline")),
    list("section", t("From above"), names.SECTION),
    number("sides", t("Corners"), {
      ...unless((d) => !["round", "oval", "heart", "drop"].includes(d.section), noShape),
    }),
    number("sharp", t("Strength"), {
      times: 100,
      unit: "%",
      ...unless((d) => d.section !== "round", noShape),
    }),
    list("morph", t("Where"), names.MORPH, unless((d) => d.section !== "round", noShape).blocked),
    number("twist", t("Twist"), { unit: "°" }),
  ),
  group(
    { title: t("Rim"), storedAs: kept("rim"), open: false },
    list("rim", t("Shape"), names.RIM),
    number("rimCount", t("Number"), {
      ...unless((d) => !["flat", "slant", "ears"].includes(d.rim), noRim),
    }),
    number("rimHeight", t("Height"), { unit: "mm", ...unless((d) => d.rim !== "flat", noRim) }),
  ),
  group(
    { title: t("Pattern"), storedAs: kept("pattern"), open: false },
    list("texture", t("Pattern"), names.TEXTURE),
    number("count", t("Around"), {
      far: 60,
      ...unless((d) => !face(d) && !["rings", "terraces"].includes(d.texture), noPattern),
    }),
    number("rows", t("Upwards"), {
      far: 40,
      ...unless(
        (d) => !face(d) && !["ribs", "flutes", "pleats", "drape"].includes(d.texture),
        noPattern,
      ),
    }),
    number("depth", t("Depth"), {
      unit: "mm",
      step: 0.5,
      ...unless((d) => d.texture !== "none", noPattern),
    }),
    number("plain", t("Plain foot"), {
      times: 100,
      unit: "%",
      ...unless((d) => d.texture !== "none", noPattern),
    }),
    number("seed", t("Variant"), {
      far: 50,
      ...unless(
        (d) => ["cracks", "pebbles", "facets", "bark", "hammered", "maze"].includes(d.texture),
        noPattern,
      ),
    }),
  ),
  group(
    { title: t("Openings"), storedAs: kept("open"), open: false },
    list(
      "open",
      t("Shape"),
      names.OPEN,
      unless((d) => !d.solid && d.water !== "tubes", t("A full pot has no openings.")).blocked,
    ),
    ...(
      [
        ["openCount", t("Around"), {}],
        ["openRows", t("Upwards"), {}],
        ["bar", t("Bars between them"), { unit: "mm", step: 0.1 }],
      ] as const
    ).map(([key, label, o]) =>
      number(key, label, {
        ...o,
        ...unless((d) => d.open !== "none" && !d.solid && d.water !== "tubes", noOpen),
      }),
    ),
  ),
  group(
    { title: t("Grooves for filament"), storedAs: kept("bands"), open: false },
    number("bands", t("Number"), {
      ...unless((d) => d.solid || d.wall >= GROOVED_WALL, t("The wall is too thin for grooves.")),
      used: () => {
        const n = grooves(state.design).length;
        return n < state.design.bands ? String(n) : undefined;
      },
    }),
    number("bandGap", t("Distance"), {
      unit: "mm",
      far: 25,
      ...unless((d) => d.bands > 1, noBands),
    }),
    number("bandsUp", t("Upwards"), {
      times: 100,
      unit: "%",
      ...unless((d) => d.bands > 0, noBands),
    }),
  ),
  markGroup("picture"),
  markGroup("text"),
  group(
    { title: t("Wall"), storedAs: kept("wall"), open: false },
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

const formats = h(
  "select",
  { "aria-label": t("File format"), title: t("File format") },
  ...FORMATS.map((f) => h("option", { value: f }, f.toUpperCase())),
);
formats.value = state.format;
formats.addEventListener("change", () => {
  state.format = formats.value as Format;
});
const save3d = button(
  t("Export"),
  () => {
    act(async () => {
      const done = busy(() => t("Building the parts…"));
      save3d.disabled = true;
      try {
        const { design } = state;
        const name = `Potzblitz ${design.style || "pot"}`;
        const file = await writer.ask({ do: "save", design, name, format: state.format });
        saveFile(file);
      } finally {
        save3d.disabled = false;
        done();
      }
    });
  },
  { class: "main" },
);
document.querySelector(".export")?.append(formats, save3d);

/** Litres from one on, else ml. */
const amount = (ml: number) =>
  ml >= 1000 ? `${(ml / 1000).toFixed(1)} l` : `${Math.round(ml / 5) * 5} ml`;
/** More of the outside leaning out than this is worth a word. */
const STEEP = 0.12;
function describe({ parts, holds, water, steep, problems }: Built): void {
  const [pot] = parts;
  const size = pot ? `${pot.size.map((v) => Number(v.toFixed(1))).join(" × ")} mm` : "";
  box("facts").replaceChildren(
    h(
      "span",
      {},
      [
        size,
        ...(holds > 0 ? [t("holds {0}", amount(holds))] : []),
        ...(water > 0 ? [t("reservoir {0}", amount(water))] : []),
        ...(parts.length > 1
          ? [[...new Set(parts.map((p) => names.PART[p.name]))].join(", ")]
          : []),
      ].join(" · "),
    ),
    ...problems.map((p) => h("span", { class: "warning" }, t(p))),
    ...(steep > STEEP
      ? [h("span", { class: "warning" }, t("Some places lean out far and may need supports."))]
      : []),
  );
}

const still = page.steady(settings);
function show(): void {
  still(() => {
    rows.sync(settings);
  });
  undo.disabled = !state.canUndo;
  redo.disabled = !state.canRedo;
  document.body.dataset.ready = "false";
  act(async () => {
    const done = busy(() => t("Building the parts…"));
    try {
      const built = await desk.ask({ do: "build", design: state.design });
      viewer?.show(inARow(built.parts));
      describe(built);
      document.body.dataset.ready = "true";
    } finally {
      done();
    }
  });
}
show();
act(() => designs.load());
if (import.meta.env.PROD) page.keepOffline();
