// The page while a light is inside, opened from disk as a user does.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { designFile } from "../app/design-file.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { DEFAULTS, type Design } from "../engine/design.ts";
import { lamps, named } from "../engine/lamps.ts";
import { decodePng } from "../kit/readme/png.ts";
import { seenIn } from "../kit/testing/graphics.ts";
import {
  drop,
  errorsOf,
  everyLanguage,
  inLanguage,
  roomFaults,
  savedBy,
  untranslated,
} from "../kit/testing/page.ts";

import { exported, facts, FIRST, open, ready, visit } from "./page.ts";

const light = (page: Page) => page.getByRole("switch", { name: "Light inside" });
const lightOn = (page: Page) => page.getByRole("button", { name: "Light on" });
const group = (page: Page, name: string) =>
  page.locator("#settings details", {
    has: page.locator("summary", { hasText: new RegExp(`^${name}`) }),
  });
/** The design as its file holds it. */
const asSaved = async (page: Page) => {
  const { bytes } = await savedBy(page, () => page.keyboard.press("Control+s"));
  return (JSON.parse(Buffer.from(bytes).toString()) as { design: Design }).design;
};
const given = async (page: Page, design: Partial<Design>) => {
  await drop(page, {
    name: "lamp.json",
    content: JSON.stringify(designFile("9.9.9").write({ ...DEFAULTS, ...design })),
  });
  await ready(page);
};
/** How bright the middle of a view is, from 0 to 255. */
const brightness = async (view: Locator) => {
  const { width, height, data } = decodePng(await seenIn(view));
  const step = data.length / (width * height);
  let [sum, n] = [0, 0];
  for (let y = Math.floor(height * 0.45); y < height * 0.6; y++)
    for (let x = Math.floor(width * 0.45); x < width * 0.55; x++, n++)
      sum += data[(y * width + x) * step] ?? 0;
  return sum / n;
};

test("a light makes a lamp of any pot, and without it the pot is as before", async ({ page }) => {
  const errors = errorsOf(page);
  await open(page);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await expect(facts(page)).toHaveText(/Parts: 2/);
  const pot = await asSaved(page);
  await light(page).check({ force: true });
  await expect(facts(page)).not.toHaveText(/Parts: 2/);
  await expect(page.locator("#light-inside [role=status]")).toContainText(
    "Put away until you turn this off: Place, Watering, Pots that join, Wall.",
  );
  // What is for plants is away, and the light is there.
  for (const name of ["Place", "Watering", "Pots that join", "Wall"])
    await expect(group(page, name)).toBeHidden();
  await expect(group(page, "Light")).toBeVisible();
  await expect(page.locator("#views").getByText("Pot alone")).toBeHidden();
  await expect(page.locator("#notes")).toContainText("LED");
  expect((await asSaved(page)).light).toBe(true);
  // One step back, and by the switch the same.
  await page.keyboard.press("Control+z");
  await expect(light(page)).not.toBeChecked();
  await expect(facts(page)).toHaveText(/Parts: 2/);
  expect(await asSaved(page)).toEqual(pot);
  await light(page).check({ force: true });
  await expect(facts(page)).not.toHaveText(/Parts: 2/);
  await light(page).uncheck({ force: true });
  await expect(facts(page)).toHaveText(/Parts: 2/);
  expect(await asSaved(page)).toEqual(pot);
  await expect(group(page, "Light")).toBeHidden();
  await expect(group(page, "Watering")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the catalogue has lamps while a light is inside", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await light(page).check({ force: true });
  await expect(page.locator(".card")).toHaveCount(lamps().length);
  const kinds = page.getByRole("combobox", { name: "Kind of design" });
  await kinds.selectOption("lamp");
  await expect(page.locator(".card:visible")).toHaveCount(
    lamps().filter((l) => l.kind === "lamp").length,
  );
  await kinds.selectOption("");
  await page.getByRole("button", { name: "Lighthouse", exact: true }).click();
  await ready(page);
  await expect(light(page)).toBeChecked();
  expect((await asSaved(page)).style).toBe("Lighthouse");
  // It is a pot of that shape without a light, and undone it is the first one.
  await light(page).uncheck({ force: true });
  await ready(page);
  await expect(page.locator(".card")).toHaveCount(CATALOGUE.length);
  for (let i = 0; i < 3; i++) await page.keyboard.press("Control+z");
  await expect(light(page)).not.toBeChecked();
  await expect(facts(page)).toHaveText(FIRST);
});

test("a pot with a light is the lamp that its card shows, and the other way around", async ({
  page,
}) => {
  await open(page);
  const card = page.locator('.card[data-name="DNA"]');
  await card.click();
  await ready(page);
  const pot = await asSaved(page);
  await light(page).check({ force: true });
  await ready(page);
  const { height, diameter, depth } = named("DNA", true) ?? pot;
  expect(await asSaved(page)).toMatchObject({ height, diameter, depth });
  await expect(page.locator("#settings").getByText(/^\d+ changed$/)).toHaveCount(0);
  await light(page).uncheck({ force: true });
  await ready(page);
  expect(await asSaved(page)).toEqual(pot);
});

test("a pot that is turned over for its light says so", async ({ page }) => {
  await open(page);
  await page.locator('.card[data-name="Tulip"]').click();
  await light(page).check({ force: true });
  await expect(page.locator("#toast")).toHaveText("It stands on what was the rim.");
});

test("the pictures in sight are drawn first", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Kind of design" }).selectOption("faces");
  const first = page.locator(".card:visible canvas").first();
  await expect(first).toHaveClass(/drawn/, { timeout: 15_000 });
  expect(await page.locator("canvas.drawn").count()).toBeLessThan(60);
  // All others come, too.
  await light(page).check({ force: true });
  await expect(page.locator(".card:visible canvas").first()).toHaveClass(/drawn/, {
    timeout: 15_000,
  });
});

test("in vase mode a lamp says that its pattern hardly shows", async ({ page }) => {
  await open(page);
  await given(page, { ...named("Cat", true), solid: true });
  await expect(page.locator("#notes")).toContainText("Turn vase mode off to see it as a shadow.");
  await page.getByRole("switch", { name: "Vase mode" }).uncheck({ force: true });
  await expect(page.locator("#notes")).not.toContainText("Turn vase mode off");
});

test("a surprise stays a lamp", async ({ page }) => {
  await open(page);
  await light(page).check({ force: true });
  await ready(page);
  const before = await facts(page).textContent();
  await page.getByRole("button", { name: "Surprise me" }).click();
  await expect(facts(page)).not.toHaveText(before ?? "");
  await ready(page);
  await expect(light(page)).toBeChecked();
  await page.keyboard.press("Control+z");
  await expect(facts(page)).toHaveText(before ?? "");
});

test("a lamp is saved, opened and exported", async ({ page }) => {
  await open(page);
  const tulip = named("Tulip", true);
  if (!tulip) throw new Error("no Tulip");
  await given(page, { ...tulip, lightWide: 31, notch: true });
  await expect(light(page)).toBeChecked();
  const own = await asSaved(page);
  expect([own.light, own.lightWide, own.notch, own.lightTurned]).toEqual([true, 31, true, true]);
  await page.reload();
  await ready(page);
  await expect(light(page)).toBeChecked();
  expect(await asSaved(page)).toEqual(own);
  const { bytes } = await exported(page);
  expect(bytes.length).toBeGreaterThan(10_000);
  await page
    .getByRole("button", { name: "New", exact: true })
    .or(page.locator("#reset"))
    .first()
    .click();
  await expect(light(page)).not.toBeChecked();
});

test("what a surprise brought goes with it, and what one has set stays", async ({ page }) => {
  await open(page);
  // As a surprise is after a reload: it has no name, and nobody has set its light.
  await given(page, { light: true, style: "", lightWide: 31, lightWall: 1.6 });
  await page.reload();
  await ready(page);
  const choose = (name: string) => page.getByRole("button", { name, exact: true });
  await choose("Jellyfish").click();
  await expect.poll(async () => (await asSaved(page)).lightWide).toBe(70);
  expect((await asSaved(page)).lightWall).toBe(1.2);
  await group(page, "Light").evaluate((e: HTMLDetailsElement) => (e.open = true));
  const wide = page.getByRole("textbox", { name: "Width of your light" });
  await wide.fill("45");
  await wide.press("Enter");
  await choose("Lighthouse").click();
  await expect.poll(async () => (await asSaved(page)).style).toBe("Lighthouse");
  expect((await asSaved(page)).lightWide).toBe(45);
});

test("whether the inside follows the pattern goes by its depth, until one says", async ({
  page,
}) => {
  await open(page);
  await given(page, { light: true, texture: "ribs", depth: 5 });
  await group(page, "Pattern").evaluate((e: HTMLDetailsElement) => (e.open = true));
  const follows = page.getByRole("switch", { name: "The inside follows the pattern" });
  await expect(follows).toBeChecked();
  await given(page, { light: true, texture: "ribs", depth: 1 });
  await expect(follows).not.toBeChecked();
  await follows.check({ force: true });
  expect((await asSaved(page)).lightEven).toBe("yes");
  await follows.uncheck({ force: true });
  expect((await asSaved(page)).lightEven).toBe("deep");
});

test("a lamp says what does not go well with its light", async ({ page }) => {
  await open(page);
  const notes = page.locator("#notes");
  await given(page, { light: true, lightWide: 60 });
  await expect(notes).toContainText("LED");
  await expect(notes).not.toContainText("The light is");
  const wide = page.getByRole("textbox", { name: "Width of your light" });
  await group(page, "Light").evaluate((e: HTMLDetailsElement) => (e.open = true));
  await wide.fill("140");
  await wide.press("Enter");
  await expect(notes).toContainText(/The light is 140\smm wide, but only \d+\smm fit/);
  await given(page, { light: true, lightWide: 60, lightWall: 3 });
  await expect(notes).toContainText("Infill shows as a shadow");
  const dark = [{ name: "", colour: "#101010" }] as unknown as Design["filaments"];
  await given(page, { light: true, filaments: dark });
  await expect(notes).toContainText("Hardly any light gets through");
  // In vase mode the slicer makes the wall, and leaves no opening and no notch.
  await given(page, { light: true, solid: true });
  await expect(notes).toContainText("set the bottom layers to 0");
  await group(page, "Light").evaluate((e: HTMLDetailsElement) => (e.open = true));
  await expect(page.getByRole("switch", { name: "Notch for the cable" })).toBeDisabled();
  await group(page, "Openings").evaluate((e: HTMLDetailsElement) => (e.open = true));
  await expect(group(page, "Openings").getByRole("radio", { name: "Honeycomb" })).toBeDisabled();
});

test("the light is shown, but not on the print bed nor cut open", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await expect(lightOn(page)).toBeHidden();
  await light(page).check({ force: true });
  await ready(page);
  const button = lightOn(page);
  await expect(button).toBeVisible();
  const view = page.locator("#view");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  const unlit = await brightness(view);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  const lit = await brightness(view);
  expect(lit).toBeGreaterThan(60);
  expect(lit).toBeGreaterThan(unlit);
  await expect(page.getByRole("button", { name: "Plain view" })).toBeDisabled();
  await page.getByRole("radio", { name: "Print bed" }).check();
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute("title", "On the print bed the light is off.");
  // It says so to a finger, too.
  await button.click({ force: true });
  await expect(page.locator("#toast")).toHaveText("On the print bed the light is off.");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("radio", { name: "Assembled" }).check();
  await expect(button).toBeEnabled();
  await page.getByRole("button", { name: "Cut open" }).click();
  await expect(button).toHaveAttribute("title", "Cut open it is shown without light.");
});

test("who has a lamp for the first time sees it lit", async ({ page }) => {
  await visit(page);
  await page.keyboard.press("Escape");
  await light(page).check({ force: true });
  await expect(lightOn(page)).toHaveAttribute("aria-pressed", "true");
});

test("a pot is never shown in the dark, not even before it is built", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = new MutationObserver(() => {
      if (document.querySelector("[data-lit]")) document.documentElement.dataset.wasLit = "true";
    });
    seen.observe(document, { subtree: true, childList: true, attributes: true });
  });
  await visit(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-was-lit", "true");
});

test("the filament of a shade is marked, as that of a pot is", async ({ page }) => {
  await open(page);
  const marked = (name: string) =>
    page.getByRole("radiogroup", { name, exact: true }).locator("input:checked");
  await expect(marked("Pot")).toHaveCount(1);
  await light(page).check({ force: true });
  await ready(page);
  await expect(marked("Shade")).toHaveCount(1);
  await expect(page.locator("#wears-pot-0")).toHaveCount(1);
  await light(page).uncheck({ force: true });
  await expect(marked("Pot")).toHaveCount(1);
});

test("where a lamp is turned over, the outline is shown and changed as it stands", async ({
  page,
}) => {
  await open(page);
  const tulip = named("Tulip", true);
  if (!tulip) throw new Error("no Tulip");
  await given(page, tulip);
  const before = (await asSaved(page)).outline;
  await group(page, "Shape")
    .first()
    .evaluate((e: HTMLDetailsElement) => (e.open = true));
  const handle = page.getByRole("slider", { name: "Outline 1", exact: true });
  const wide = await handle.getAttribute("aria-valuenow");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await ready(page);
  const after = (await asSaved(page)).outline;
  const moved = before.flatMap((p, i) =>
    JSON.stringify(p) === JSON.stringify(after[i]) ? [] : [i],
  );
  // What is shown lowest is the rim of the pot.
  expect(moved).toEqual([before.length - 1]);
  expect(Number(await handle.getAttribute("aria-valuenow"))).toBeGreaterThan(Number(wide));
  await page.keyboard.press("Control+z");
  await ready(page);
  expect((await asSaved(page)).outline).toEqual(before);
});

test("every text of a lamp goes through the translation", async ({ page }) => {
  await inLanguage(page, "Potsblitz", "test");
  await open(page);
  for (const design of [{ light: true }, { light: true, solid: true, lightWide: 150 }]) {
    await given(page, design);
    expect(await untranslated(page, { except: "#printer optgroup, .cards" })).toEqual([]);
  }
});

test("the texts of a lamp have room in every language", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  await given(page, { light: true, notch: true });
  const faults = await roomFaults(page, {
    ...everyLanguage(page, "Potsblitz", () => visit(page)),
    texts: "#views label, #light-inside .name",
  });
  expect(faults).toEqual([]);
});
