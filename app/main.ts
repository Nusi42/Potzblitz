// The page: settings on the left, the solid in 3D, and its file.
import { LIMITS, toDesign, type Design } from "../engine/design.ts";
import type { Solid } from "../engine/build.ts";
import { writeStl } from "../kit/print/stl.ts";
import { button, byId, h } from "../kit/ui/dom.ts";
import { openFile, saveFile } from "../kit/ui/files.ts";
import { iconSet } from "../kit/ui/icons.ts";
import { LANGUAGES, setDirection } from "../kit/ui/lang.ts";
import * as page from "../kit/ui/page.ts";
import { group, Rows } from "../kit/ui/rows.ts";
import { Desk, Superseded } from "../kit/work/desk.ts";
import { changeLanguage, language, t } from "./lang.ts";
import { State } from "./state.ts";
import { Viewer } from "./viewer.ts";
import type { Answers, Request } from "./worker.ts";
import EngineWorker from "./worker.ts?worker&inline";

setDirection(language);
const box = (id: string) => byId(id, HTMLElement);
const { icon, does } = iconSet({});
const toast = page.announcer(box("toast"), 5000);
const busy = page.busyLine(box("working"), { after: 1000 });
const desk = new Desk<Request, Answers>(() => new EngineWorker(), { answers: "at once" });
const rows = new Rows((name) => t("Help: {0}", name));

/** Runs what a button asks for and says what went wrong. */
function act(work: () => Promise<void>): void {
  work().catch((e: unknown) => {
    if (!(e instanceof Superseded)) toast(t(e instanceof Error ? e.message : String(e)));
  });
}

let viewer: Viewer | undefined;
try {
  viewer = new Viewer(byId("view", HTMLCanvasElement));
} catch (e) {
  toast(t(e instanceof Error ? e.message : String(e)));
}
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
  act(() => openDesign(file));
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
});

const about = byId("about", HTMLDialogElement);
about.append(
  h("h2", { id: "about-title" }, "Potzblitz"),
  h("p", {}, t("Version {0}", VERSION)),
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

const size = (key: keyof Design, label: string) =>
  rows.number(
    label,
    () => state.design[key],
    (v) => {
      state.set({ [key]: v });
    },
    { min: LIMITS[key][0], max: LIMITS[key][1], step: 1, unit: "mm" },
  );
const settings = box("settings");
settings.setAttribute("aria-label", t("Settings"));
byId("view", HTMLCanvasElement).setAttribute("aria-label", t("Preview"));
settings.append(
  group(
    { title: t("Size"), storedAs: "Potzblitz.open.size", open: true },
    size("width", t("Width")),
    size("depth", t("Depth")),
    size("height", t("Height")),
  ),
);

let solid: Solid | undefined;
const save3d = button(
  t("Export"),
  () => {
    if (solid) saveFile({ name: "Potzblitz.stl", bytes: writeStl("Potzblitz", [solid]) });
  },
  { class: "main" },
);
document.querySelector(".export")?.append(save3d);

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
      solid = await desk.ask({ do: "build", design: state.design });
      viewer?.show(solid);
      box("facts").textContent = `${solid.size.join(" × ")} mm`;
      document.body.dataset.ready = "true";
    } finally {
      done();
    }
  });
}
show();
if (import.meta.env.PROD) page.keepOffline();
