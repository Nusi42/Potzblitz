// The scenes of the README's animations, played on the built page.
import { test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { Recorder } from "../../kit/readme/recorder.ts";
import { drop, visitedBefore } from "../../kit/testing/page.ts";

const FILE = pathToFileURL("dist/index.html").href;
const filament = (name: string, colour: string) => ({ name, colour });
const FOUR = [
  filament("Slate", "#43484e"),
  filament("Cream", "#f4efe6"),
  filament("Petrol", "#2f6f73"),
  filament("Ochre", "#e0a83c"),
];
const TUB = [0.8, 0.93, 0.98, 1, 1, 0.99, 0.96, 0.92, 0.88];

/** What the page begins with on a light screen; a file that names none means others. */
const USUAL = [filament("", "#43484e"), filament("", "#f4efe6")];

/** Opens the page with a design; what is not said is as usual. */
async function open(page: Page, design?: object): Promise<Recorder> {
  const ready = () => page.waitForFunction(() => document.body.dataset.ready === "true");
  await visitedBefore(page, "Potsblitz");
  await page.goto(FILE);
  await ready();
  if (design) {
    // It comes as a file; loaded anew, the page has nothing to undo.
    const file = {
      ...{ program: "Potsblitz", format: 1, version: "0.5.0" },
      design: { height: 125, diameter: 135, filaments: USUAL, ...design },
    };
    await drop(page, { name: "a.json", content: JSON.stringify(file) });
    await page.waitForFunction(() => document.body.dataset.ready === "false");
    await ready();
    await page.reload();
    await ready();
  }
  return new Recorder(page, { ready: 'body[data-ready="true"]', view: 820 });
}
const group = (page: Page, title: string) =>
  page.locator("#settings details", { has: page.locator("summary", { hasText: title }) }).first();
const list = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const choice = (page: Page, row: string, name: string) =>
  page
    .getByRole("radiogroup", { name: row, exact: true, includeHidden: true })
    .getByRole("radio", { name, exact: true, includeHidden: true });
const card = (page: Page, name: string) => page.locator(`.card[data-name="${name}"]`);
const tile = (page: Page, title: string, name: string) =>
  group(page, title).getByRole("radio", { name, includeHidden: true });
const slider = (page: Page, key: string) =>
  page.locator(`[data-key="${key}"] input[type=range]`).first();
const mix = (page: Page, name: string) =>
  page.locator(".mixes").getByRole("button", { name, exact: true });

test("hero", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "none", filaments: FOUR, style: "Plain" });
  await r.start(700);
  await r.click(tile(page, "Shape", "Flower"), 600);
  await r.slide(slider(page, "twist"), 110, 700);
  await r.click(tile(page, "Rim", "Waves"), 600);
  await r.click(mix(page, "Spiral"), 900);
  await r.choose(list(page, "Water"), "Holes and saucer", 700);
  await r.turn(170, -40, 10, 500);
  await r.turn(-60, 60, 6, 500);
  await r.click(page.getByRole("radio", { name: "Print bed" }), 1500);
  r.save("hero");
});

test("designs", async ({ page }) => {
  const r = await open(page);
  // The small pictures of the cards come after the pot.
  await page.waitForTimeout(4000);
  await r.start();
  const kinds = page.getByRole("combobox", { name: "Kind of design" });
  await r.click(card(page, "Beehive"), 700);
  await r.choose(kinds, "Woven", 500);
  await r.click(page.locator(".card:visible").nth(1), 900);
  await r.choose(kinds, "Faces", 500);
  await r.click(card(page, "Cat"), 1000);
  const dice = page.locator(".kinds button");
  for (let i = 0; i < 4; i++) await r.click(dice, 900);
  r.save("designs");
});

test("patterns", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "none", style: "Plain" });
  await r.start();
  for (const name of ["Knit", "Honeycomb", "Scales", "Weave", "Sea waves", "Maze"])
    await r.click(tile(page, "Pattern", name), 900);
  await r.slide(slider(page, "depth"), 6, 1200);
  r.save("patterns");
});

test("drawn", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "none", filaments: FOUR.toReversed() });
  await r.start();
  await r.click(tile(page, "Pattern", "My own"), 400);
  const canvas = page.locator("canvas.drawing");
  await canvas.scrollIntoViewIfNeeded();
  const line = async (tool: string, ink: number, ...at: [number, number][]) => {
    await page.locator(`.sketch input[value="${tool}"]`).check({ force: true });
    await page.locator('.sketch input[name="drawing-ink"]').nth(ink).check({ force: true });
    const box = await canvas.boundingBox();
    if (!box) throw new Error("no canvas");
    const [first, ...others] = at.map(([x, y]) => [box.x + x * box.width, box.y + y * box.height]);
    await page.mouse.move(first?.[0] ?? 0, first?.[1] ?? 0);
    await page.mouse.down();
    for (const [x = 0, y = 0] of others) {
      await page.mouse.move(x, y, { steps: 5 });
      await r.shot(90);
    }
    await page.mouse.up();
    await r.shot(500);
  };
  await line(
    "brush",
    1,
    [0.2, 0.55],
    [0.32, 0.38],
    [0.46, 0.4],
    [0.55, 0.6],
    [0.7, 0.66],
    [0.83, 0.5],
  );
  await line("brush", 3, [0.36, 0.7], [0.4, 0.76]);
  await line("spray", 2, [0.66, 0.3], [0.7, 0.34]);
  await r.click(choice(page, "Repeat", "Diagonally around"), 1300);
  await r.click(choice(page, "Repeat", "In one row around"), 1100);
  await r.click(choice(page, "Repeat", "Everywhere"), 900);
  await r.turn(150, 0, 10, 1200);
  r.save("drawn");
});

test("lamps", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("Potsblitz.lit", "true");
  });
  const r = await open(page);
  // The small pictures of the cards come after the pot.
  await page.waitForTimeout(4000);
  await r.start();
  await r.click(page.getByRole("switch", { name: "Light inside" }), 2000);
  await page.waitForTimeout(6000);
  const kinds = page.getByRole("combobox", { name: "Kind of design" });
  const show = async (kind: string, name: string) => {
    await r.choose(kinds, kind, 300);
    await card(page, name).scrollIntoViewIfNeeded();
    await r.click(card(page, name), 1600);
  };
  await show("Lamps (10)", "Lighthouse");
  await show("Faces", "Cat");
  await show("Nature", "Tulip");
  await r.slide(slider(page, "lightWall"), 3, 1200);
  await r.click(page.getByRole("button", { name: "Light on" }), 1000);
  await r.click(page.getByRole("button", { name: "Light on" }), 1300);
  r.save("lamps");
});

test("joined", async ({ page }) => {
  const r = await open(page, {
    ...{ outline: TUB, texture: "none", water: "none", height: 100, diameter: 130 },
    ...{ filaments: FOUR, wears: { side: 1, saucer: 2 } },
  });
  await r.start();
  const more = page.locator('[data-key="around"] button').last();
  await r.click(more, 900);
  for (let i = 0; i < 5; i++) await r.click(more, 450);
  await r.slide(slider(page, "aroundWide"), 0.65, 900);
  await r.click(tile(page, "Shape", "Star"), 1100);
  await r.choose(list(page, "Watering of the others"), "Holes and saucer", 1100);
  await r.turn(120, -50, 10, 700);
  await r.click(page.getByRole("radio", { name: "Print bed" }), 1500);
  r.save("joined");
});

test("filaments", async ({ page }) => {
  const r = await open(page, {
    ...{ outline: TUB, texture: "knit", count: 24, rows: 12, depth: 4, style: "Knit" },
    filaments: FOUR,
  });
  await r.start();
  for (const name of ["Two-tone pattern", "Dipped", "Running glaze", "Waves", "Checks"])
    await r.click(mix(page, name), 1000);
  await r.click(mix(page, "All filaments in turn"), 900);
  await r.turn(150, 0, 12, 1200);
  r.save("filaments");
});

test("spool", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "ribs", count: 40, style: "Ribs" });
  await r.start();
  const first = page.locator(".filament-list > li").first();
  await r.click(first.getByRole("button", { name: /^More about/ }), 500);
  for (const name of ["Rainbow", "Sunset", "Ocean"])
    await r.click(first.getByRole("button", { name }), 1100);
  await r.turn(130, 20, 10, 1200);
  r.save("spool");
});

test("water", async ({ page }) => {
  // What lies in the pot is seen against it.
  const wears = { saucer: 1, tray: 1, insert: 1, cup: 1, stand: 1, float: 1, dipstick: 1 };
  const r = await open(page, { outline: TUB, texture: "none", style: "Plain", wears });
  await r.start();
  await r.click(page.locator("#cut"), 700);
  for (const name of ["Holes and saucer", "Hidden tray, turned shut", "Reservoir, soil as a wick"])
    await r.choose(list(page, "Water"), name, 1500);
  await r.slide(slider(page, "reservoir"), 55, 1300);
  // It is seen from outside.
  await r.click(page.locator("#cut"), 700);
  const wrap = page.getByRole("switch", { name: "Wrap-around tray" });
  await r.click(wrap, 1100);
  await r.click(choice(page, "Its edge", "Waves"), 1500);
  await r.click(wrap, 300);
  await r.click(page.locator("#cut"), 500);
  await r.choose(list(page, "Water"), "Glass tubes in a full pot", 1500);
  await r.choose(list(page, "Water"), "Cup at the foot, in one piece", 1700);
  r.save("water");
});

test("forms", async ({ page }) => {
  const r = await open(page);
  // The small pictures of the cards come after the pot.
  await page.waitForTimeout(4000);
  await r.start();
  const kinds = page.getByRole("combobox", { name: "Kind of design" });
  /** One of the designs, and what one of its numbers does. */
  const show = async (kind: string, name: string, key: string, to: number) => {
    await r.choose(kinds, kind, 300);
    // It may be further down in the list of designs.
    await card(page, name).scrollIntoViewIfNeeded();
    await r.click(card(page, name), 1300);
    await r.slide(slider(page, key), to, 1200);
  };
  await show("Wild", "Early Bird", "windowWide", 88);
  await show("Grooves", "Trident", "armLow", 0.35);
  await show("Several colours", "Plus One", "innerUp", 50);
  await show("Nature", "Stumped", "stumpUp", 75);
  r.save("forms");
});

/** A bird, drawn for this. */
const BIRD = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M20 118C48 60 108 44 142 76L182 84 148 104C142 156 78 172 48 138L8 152Z" fill="#2f6f73"/>
  <path d="M62 116C82 88 112 92 122 112 108 138 78 142 62 116Z" fill="#e0a83c"/>
  <circle cx="136" cy="84" r="6" fill="#f4efe6"/>
</svg>`;
test("picture", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "none", filaments: FOUR.toReversed() });
  await r.start();
  const chosen = page.waitForEvent("filechooser");
  await r.click(page.getByRole("button", { name: "Choose a picture…", includeHidden: true }), 200);
  await (
    await chosen
  ).setFiles({ name: "bird.svg", mimeType: "image/svg+xml", buffer: Buffer.from(BIRD) });
  await r.shot(900);
  const picture = group(page, "Picture");
  await r.choose(
    picture.getByRole("combobox", { name: "Turn it into" }),
    "Colours: a part for each",
    1100,
  );
  await picture.locator(".flat").scrollIntoViewIfNeeded();
  /** Takes something on the wall laid flat and pulls it so far. */
  const pull = async (what: string, x: number, y: number, hold: number) => {
    const target = picture.locator(`${what}:visible`).first();
    const at = await target.boundingBox();
    if (!at) throw new Error(`no ${what}`);
    const from = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
    await r.moveTo(target);
    await r.drag(from, { x: from.x + x, y: from.y + y }, 8, hold);
  };
  await pull(".grip", -26, -10, 900);
  await pull(".grip", 26, 2, 600);
  await pull(".handle", 14, -14, 900);
  const more = page.locator('[data-key="picture.times"] button').last();
  await r.click(more, 500);
  await r.click(more, 800);
  await r.type(page.getByRole("textbox", { name: "Text", includeHidden: true }), "Tweet!", 900);
  await r.turn(150, 0, 12, 1200);
  r.save("picture");
});

test("place", async ({ page }) => {
  const r = await open(page, { outline: TUB, texture: "scales", count: 16, rows: 9, depth: 4 });
  await r.start();
  await r.click(choice(page, "Legs", "Splayed"), 1100);
  await r.slide(slider(page, "legHeight"), 95, 1000);
  await r.click(choice(page, "Place", "Hanging"), 1200);
  await r.click(choice(page, "Place", "On the wall"), 900);
  await r.turn(120, 0, 10, 1200);
  r.save("place");
});
