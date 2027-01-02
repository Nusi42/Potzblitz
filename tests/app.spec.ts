// The built page, opened from disk as a user does.
import { CATALOGUE } from "../engine/catalogue.ts";
import { NO_TEXT } from "../engine/marks.ts";
import { designFile } from "../app/design-file.ts";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { drawsAll, loseGraphics, seenIn } from "../kit/testing/graphics.ts";
import {
  asUsual,
  covered,
  drop,
  firstVisitFaults,
  inLanguage,
  keepsNothing,
  tooWide,
  untranslated,
} from "../kit/testing/page.ts";
import { alike } from "../kit/testing/pictures.ts";
import { copyFaults, devFaults } from "../kit/testing/site.ts";

async function open(page: Page): Promise<void> {
  await asUsual(page, "Potsblitz");
  await visit(page);
}
async function visit(page: Page): Promise<void> {
  await page.goto(pathToFileURL("dist/index.html").href);
  await ready(page);
}
/** Many browsers that start at once make the first pot wait for some seconds. */
const ready = (page: Page) => page.locator('body[data-ready="true"]').waitFor({ timeout: 15_000 });
/** What the page begins with. */
const FIRST = /^13\d(\.\d)? × 13\d(\.\d)? × 140\smm/;
const facts = (page: Page) => page.locator("#facts");
/** One of a few choices that are shown as pictures. */
const choice = (page: Page, row: string, name: string) =>
  page
    .getByRole("radiogroup", { name: row, exact: true })
    .getByRole("radio", { name, exact: true });
const diameter = (page: Page) => page.getByRole("textbox", { name: "Diameter", exact: true });

const DESIGNS = CATALOGUE.length;

test("a size changes the solid, undo takes it back, and it is kept", async ({ page }) => {
  await open(page);
  await expect(facts(page)).toHaveText(FIRST);
  await diameter(page).fill("155,5");
  await diameter(page).press("Enter");
  await expect(facts(page)).toHaveText(/^15\d(\.\d)? × /);
  await page.keyboard.press("Control+z");
  await expect(facts(page)).toHaveText(FIRST);
  await page.keyboard.press("Control+Shift+z");
  await expect(facts(page)).toHaveText(/^15\d(\.\d)? × /);
  await page.reload();
  await expect(facts(page)).toHaveText(/^15\d(\.\d)? × /);
});

test("under a dialog no key and no file changes anything", async ({ page }) => {
  await open(page);
  await diameter(page).fill("90");
  await diameter(page).press("Enter");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "About", exact: true }).click();
  await page.keyboard.press("Control+z");
  await drop(page, asFile(SMALL));
  await page.getByRole("button", { name: "Close" }).click();
  await expect(facts(page)).toHaveText(/^9\d(\.\d)? × /);
});

const saved = (design: object, format = 1) =>
  JSON.stringify({ program: "Potsblitz", format, version: "0.5.0", design });
const SMALL = saved({ diameter: 60, height: 50 });
/** A file with this in it. */
const asFile = (content: string) => ({ name: "a.json", content });

test("a design is dropped, saved and exported", async ({ page }) => {
  await open(page);
  expect((await drop(page, "words")).marked).toBe(false);
  expect(await drop(page, asFile(SMALL))).toEqual({ taken: true, marked: true });
  await expect(facts(page)).toHaveText(/^60 × 60 × 50\smm/);
  await drop(page, asFile("no design"));
  await expect(page.locator("#toast")).toHaveText("This file holds no design of this program.");
  // In a field, too, and never the browser's own dialog.
  await diameter(page).fill("70");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("Control+s"),
  ]);
  expect(file.suggestedFilename()).toBe("Potsblitz pot.json");
  const text = readFileSync(await file.path(), "utf8");
  expect(JSON.parse(text)).toMatchObject({
    program: "Potsblitz",
    format: 1,
    design: { diameter: 70 },
  });
  // Opened again it is the same, and nothing of it was left out.
  await diameter(page).fill("90");
  await diameter(page).press("Enter");
  await expect(facts(page)).toHaveText(/^90 × /);
  await page.evaluate(() => {
    const toast = document.getElementById("toast");
    if (toast) toast.textContent = "";
  });
  await drop(page, asFile(text));
  await expect(facts(page)).toHaveText(/^70 × 70 × 50\smm/);
  await expect(page.locator("#toast")).toHaveText("");
  await ready(page);
  const format = page.getByRole("combobox", { name: "File format" });
  await expect(format).toHaveValue("3mf");
  await format.selectOption("stl");
  const [solid] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(solid.suggestedFilename()).toBe("Potsblitz pot.stl");
  const stl = readFileSync(await solid.path());
  expect(stl.length).toBe(84 + 50 * stl.readUInt32LE(80));
  // The next visit begins with the format of the last one.
  await page.reload();
  await expect(format).toHaveValue("stl");
});

test("a file is pasted, but text for a field stays text", async ({ page }) => {
  await open(page);
  const paste = (into: string, text: string) =>
    page.evaluate(
      ([into = "", text = "", small = ""]) => {
        const clipboardData = new DataTransfer();
        clipboardData.items.add(new File([small], "a.json"));
        if (text) clipboardData.setData("text/plain", text);
        const event = new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        });
        document.querySelector(into)?.dispatchEvent(event);
        return event.defaultPrevented;
      },
      [into, text, SMALL],
    );
  expect(await paste("#settings input:not([type=range])", "words")).toBe(false);
  await expect(facts(page)).toHaveText(FIRST);
  expect(await paste("body", "words")).toBe(true);
  await expect(facts(page)).toHaveText(/^60 × 60 × 50\smm/);
});

test("the view follows the pointer, the wheel and the keys, and comes back", async ({ page }) => {
  await open(page);
  const view = page.locator("#view");
  const seen = () => seenIn(view);
  const first = await seen();
  await view.hover();
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 3 });
  await page.mouse.up();
  const turned = await seen();
  expect(alike(turned, first)).toBe(false);
  await page.mouse.wheel(0, -300);
  const closer = await seen();
  expect(alike(closer, turned)).toBe(false);
  await view.press("ArrowLeft");
  expect(alike(await seen(), closer)).toBe(false);
  await view.dblclick();
  // Without the frame of what the keys go to.
  await view.blur();
  expect(alike(await seen(), first)).toBe(true);
  // The graphics card is taken away and given back.
  await loseGraphics(page.locator("#view"));
  expect(alike(await seen(), first)).toBe(true);
});

test("colours and language are chosen and kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  expect(await theme()).toBe("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(theme).toBe("dark");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Colours: like the system" }).click();
  expect(await theme()).toBe("light");
  await page.getByRole("combobox", { name: "Language" }).selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect.poll(theme).toBe("light");
});

test("a group stays folded in another language", async ({ page }) => {
  await open(page);
  await page.locator("summary").first().click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("de");
  await expect(page.locator("details.group").first()).not.toHaveAttribute("open");
});

test("a reset is undone", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Terracotta" }).click();
  await expect(facts(page)).toHaveText(/× 120\smm/);
  await page.getByRole("button", { name: "Reset to standard settings" }).click();
  await expect(facts(page)).toHaveText(FIRST);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(facts(page)).toHaveText(/× 120\smm/);
});

for (const theme of ["light", "dark"] as const)
  test(`a reset brings back the filaments that go with a ${theme} page`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await open(page);
    const kept = async () => {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Save", exact: true }).click(),
      ]);
      const text = readFileSync(await file.path(), "utf8");
      const { filaments, material } = designFile("").read(JSON.parse(text)).design;
      return [material, ...filaments.map((f) => f.colour)].join(" ");
    };
    const usual = theme === "dark" ? "petg #f4efe6 #43484e" : "petg #43484e #f4efe6";
    await page.getByRole("combobox", { name: "Material" }).selectOption("asa");
    await page.getByRole("button", { name: "Terracotta" }).click();
    await page
      .getByRole("group", { name: "Filaments in the printer" })
      .getByRole("button", { name: "Add a filament" })
      .click();
    await page.keyboard.press("Escape");
    await expect.poll(kept).toMatch(/^asa( #\w+){3}$/);
    const own = await kept();
    await page.getByRole("button", { name: "Reset to standard settings" }).click();
    await expect.poll(kept).toBe(usual);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(kept).toBe(own);
  });

test("the picture follows while a slider is dragged", async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(async () => {
    const facts = document.querySelector("#facts");
    const input = document.querySelector<HTMLInputElement>('#settings input[type="range"]');
    if (!facts || !input) return 0;
    let changes = 0;
    new MutationObserver(() => {
      if (document.body.dataset.ready === "false") changes++;
    }).observe(facts, { childList: true });
    // On a busy computer it takes longer until the second one is there.
    const enough = (i: number) => i >= 150 || (i >= 40 && changes > 1);
    for (let i = 0; !enough(i); i++) {
      input.value = String(Number(input.value) + 1);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((done) => {
        setTimeout(done, 60);
      });
    }
    return changes;
  });
  expect(seen).toBeGreaterThan(1);
});

test("a part too large for the chosen printer is told", async ({ page }) => {
  await open(page);
  await diameter(page).fill("200");
  await diameter(page).press("Enter");
  await ready(page);
  await expect(page.locator("#notes")).not.toContainText("larger than your print bed");
  await page.getByRole("button", { name: "Printer" }).click();
  await page.getByRole("combobox", { name: "Printer" }).selectOption("Bambu Lab A1 mini");
  await expect(page.locator("#notes")).toContainText("larger than your print bed");
  await page.reload();
  await expect(page.locator("#notes")).toContainText("larger than your print bed");
});

test("parts that need several print beds say so, and are saved as a file for each", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await ready(page);
  await expect(facts(page)).toHaveText(/Parts: 2 · on 2 print beds/);
  // Two fine solids: seconds, and more beside other browsers.
  const saved = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: "Export" }).click();
  expect((await saved).suggestedFilename()).toMatch(/\.zip$/);
});

test("weight and time are told, and the cost once the price is known", async ({ page }) => {
  await open(page);
  const taken = facts(page).locator("span", { hasText: /^About/ });
  await expect(taken).toHaveText(/^About \d+ g PETG, (\d+ h )?\d+ min to print$/);
  await page.getByRole("button", { name: "Menu" }).click();
  const price = page.getByRole("textbox", { name: "Filament: price per kg" });
  await price.fill("19,90");
  await price.press("Tab");
  await expect(taken).toHaveText(/, filament for \d+\.\d\d$/);
  const before = await taken.textContent();
  await page.reload();
  await expect(taken).toHaveText(before ?? "");
});

test("a design has a name, and its file too", async ({ page }) => {
  await open(page);
  await page.getByRole("textbox", { name: "File name" }).fill("Basil: 1/2");
  const file = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: "Export" }).click();
  expect((await file).suggestedFilename()).toBe("Basil 1 2.3mf");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "File name" })).toHaveValue("Basil: 1/2");
});

test("every text of the page goes through the translation", async ({ page }) => {
  await inLanguage(page, "Potsblitz", "test");
  await open(page);
  // Names of files, printers and designs are the same everywhere.
  expect(
    await untranslated(page, { same: [/^Potsblitz /], except: "#printer optgroup, .cards" }),
  ).toEqual([]);
});

test("a design is chosen from its picture, and keeps the watering", async ({ page }) => {
  // Every design is drawn, which takes most of the usual time on an idle computer.
  test.setTimeout(90_000);
  await open(page);
  await expect(page.locator(".card")).toHaveCount(DESIGNS);
  await page.getByRole("combobox", { name: "Water" }).selectOption("cup");
  await expect(facts(page)).toHaveText(/Parts: [3-9]/);
  await page.getByRole("combobox", { name: "Kind of design" }).selectOption("woven");
  await expect(page.locator(".card:visible")).toHaveCount(
    CATALOGUE.filter((s) => s.kind === "woven").length,
  );
  const jumper = page.getByRole("button", { name: "Grandma's Jumper" });
  await jumper.click();
  await expect(jumper).toHaveAttribute("aria-pressed", "true");
  await expect(facts(page)).toHaveText(/× 130\smm .*reservoir \d+\sml.*Parts: [3-9]/);
  await ready(page);
  const [file] = await Promise.all([
    // Large parts take their time.
    page.waitForEvent("download", { timeout: 15_000 }),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("Potsblitz Grandma's Jumper.zip");
  // Every picture is drawn in the end.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            [...document.querySelectorAll<HTMLCanvasElement>(".card canvas")].filter((c) =>
              c
                .getContext("2d")
                ?.getImageData(0, 0, c.width, c.height)
                .data.some((v) => v > 0),
            ).length,
        ),
      { timeout: 60_000 },
    )
    .toBe(DESIGNS);
});

test("parts are looked at together, on the print bed, or the pot alone", async ({ page }) => {
  await open(page);
  const views = page.getByRole("radiogroup", { name: "View" });
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await expect(facts(page)).toHaveText(/Parts: 2/);
  await ready(page);
  const seen = () => seenIn(page.locator("#view"));
  const pictures = [await seen()];
  for (const name of ["Print bed", "Pot alone"]) {
    await views.getByRole("radio", { name }).check();
    pictures.push(await seen());
  }
  const [together = Buffer.of(), parts = Buffer.of(), pot = Buffer.of()] = pictures;
  expect(alike(together, parts)).toBe(false);
  expect(alike(parts, pot)).toBe(false);
  await page.reload();
  await expect(views.getByRole("radio", { name: "Pot alone" })).toBeChecked();
});

test("the pot alone is a view only where there is more", async ({ page }) => {
  await open(page);
  const alone = page.locator("#views").getByRole("radio", { name: "Pot alone" });
  const all = page.locator("#views").getByRole("radio", { name: "Assembled" });
  await expect(alone).toBeDisabled();
  await expect(alone).toHaveAccessibleDescription("There is only the pot.");
  const water = page.getByRole("combobox", { name: "Water", exact: true });
  await water.selectOption("saucer");
  await alone.check();
  await water.selectOption("none");
  await expect(alone).toBeDisabled();
  await expect(all).toBeChecked();
  // It is still the one that was chosen.
  await water.selectOption("saucer");
  await expect(alone).toBeChecked();
});

test("the print bed and the pot are each looked at as they were last", async ({ page }) => {
  await open(page);
  const view = page.locator("#view");
  const seen = () => seenIn(view);
  const go = (name: string) => page.getByRole("radio", { name }).check();
  await go("Print bed");
  const bed = await seen();
  await go("Assembled");
  await view.hover();
  await page.mouse.wheel(0, -300);
  await view.press("ArrowLeft");
  await view.blur();
  await page.mouse.move(0, 0);
  const near = await seen();
  await go("Print bed");
  expect(alike(await seen(), bed)).toBe(true);
  await go("Assembled");
  expect(alike(await seen(), near)).toBe(true);
});

test("the pot is cut open, where there is something to see in it", async ({ page }) => {
  await open(page);
  const seen = () => seenIn(page.locator("#view"));
  const whole = await seen();
  const cut = page.getByRole("button", { name: "Cut open" });
  await cut.click();
  await expect(cut).toHaveAttribute("aria-pressed", "true");
  expect(alike(await seen(), whole)).toBe(false);
  await page.getByRole("radio", { name: "Print bed" }).check();
  await expect(cut).toBeDisabled();
  await expect(cut).toHaveAttribute("title", "On the print bed nothing is cut open.");
  await page.getByRole("radio", { name: "Assembled" }).check();
  await cut.click();
  await cut.blur();
  await page.mouse.move(0, 0);
  expect(alike(await seen(), whole)).toBe(true);
});

test("a pot looks as it comes off the printer, until one wants it plain", async ({ page }) => {
  await open(page);
  const seen = () => seenIn(page.locator("#view"));
  const plain = page.getByRole("button", { name: "Plain view" });
  await expect(plain).toHaveAttribute("aria-pressed", "true");
  const before = await seen();
  await plain.click();
  await expect(plain).toHaveAttribute("aria-pressed", "false");
  expect(alike(await seen(), before)).toBe(false);
  await page.reload();
  await expect(plain).toHaveAttribute("aria-pressed", "false");
});

test("a part leads to its settings, and the sizes are beside it", async ({ page }) => {
  await open(page);
  await expect(page.locator(".size")).toHaveText([
    /^13\d(\.\d)?\smm$/,
    /^13\d(\.\d)?\smm$/,
    /^140\smm$/,
  ]);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await expect(facts(page)).toHaveText(/Parts: 2/);
  const watering = page.locator("details", {
    has: page.locator("summary", { hasText: /^Watering/ }),
  });
  await watering.locator("summary").click();
  await expect(watering).not.toHaveAttribute("open");
  // From below there is the saucer in the middle.
  await page.getByRole("button", { name: "Below" }).click();
  const view = page.locator("#view");
  await view.hover();
  await expect(view).toHaveAttribute("title", "Saucer");
  await view.click();
  await expect(watering).toHaveAttribute("open");
});

test("sizes that turn out of the view do not make the page larger", async ({ page }) => {
  await open(page);
  const view = await page.locator("#view").boundingBox();
  if (!view) throw new Error("no view");
  const [x, y] = [view.x + view.width / 2, view.y + view.height / 2];
  let outside = 0;
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(x, y);
    if (i < 4) await page.mouse.wheel(0, -300);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + (i % 2 ? 60 : -60), { steps: 3 });
    await page.mouse.up();
    const seen = await page.evaluate(async () => {
      await new Promise((done) => {
        requestAnimationFrame(() => requestAnimationFrame(done));
      });
      const page = document.documentElement;
      const sizes = [...document.querySelectorAll<HTMLElement>(".size:not([hidden])")];
      return {
        outside: sizes.some((s) => {
          const { right, bottom } = s.getBoundingClientRect();
          return right > innerWidth || bottom > innerHeight;
        }),
        larger: page.scrollWidth > innerWidth || page.scrollHeight > innerHeight,
      };
    });
    if (seen.outside) outside++;
    expect(seen.larger).toBe(false);
  }
  // Otherwise this would have shown nothing.
  expect(outside).toBeGreaterThan(0);
});

test("a pattern is chosen from pictures of the pot as it is", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Terracotta" }).click();
  const patterns = page.locator("details", {
    has: page.locator("summary", { hasText: /^Pattern/ }),
  });
  await patterns.locator("summary").click();
  const picture = (name: string) =>
    patterns
      .locator("label", { has: page.getByRole("radio", { name, exact: true }) })
      .locator("canvas")
      .evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect.poll(async () => (await picture("Bark")) !== (await picture("None"))).toBe(true);
  const before = await picture("Rings");
  await patterns.getByRole("radio", { name: "Rings" }).check();
  await expect(patterns.getByText("Number upwards").first()).toBeVisible();
  // Another pot has other pictures.
  await diameter(page).fill("70");
  await diameter(page).press("Enter");
  await expect.poll(async () => (await picture("Rings")) === before).toBe(false);
});

test("a part is printed in the filament that is chosen for it", async ({ page }) => {
  await open(page);
  const list = page.getByRole("group", { name: "Filaments in the printer" });
  const chosen = (part: string) => page.getByRole("radiogroup", { name: part, exact: true });
  const saucer = chosen("Saucer");
  await expect(saucer).toBeHidden();
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await expect(saucer).toBeVisible();
  const before = await seenIn(page.locator("#view"));
  await list.getByRole("button", { name: "Add a filament" }).click();
  await page.keyboard.type("Sky");
  await page.keyboard.press("Tab");
  await list.getByRole("button", { name: "More about Sky" }).click();
  await list.getByRole("textbox", { name: "Sky as hex, RGB or CMYK" }).fill("#3090ff");
  await page.keyboard.press("Enter");
  await saucer.getByRole("radio", { name: "Sky" }).check({ force: true });
  await ready(page);
  expect(alike(await seenIn(page.locator("#view")), before)).toBe(false);
  // Another look keeps them; what goes, falls back to the first.
  await page.getByRole("button", { name: "Terracotta" }).click();
  await expect(saucer.getByRole("radio", { name: "Sky" })).toBeChecked();
  await list.getByRole("button", { name: "Delete Filament 1" }).click();
  await expect(chosen("Pot").getByRole("radio", { name: "Filament 1" })).toBeChecked();
  await expect(saucer.getByRole("radio", { name: "Sky" })).toBeChecked();
  await list.getByRole("button", { name: "Delete Sky" }).click();
  await expect(saucer).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect(saucer.getByRole("radio", { name: "Sky" })).toBeChecked();
});

test("a drawing shows what a setting does, before and while it is changed", async ({ page }) => {
  await open(page);
  const drawing = page.locator("#inset");
  await expect(drawing).toBeHidden();
  // Pointing at it is enough.
  await page.locator('[data-key="height"]').hover();
  await expect(drawing).toContainText("140\u00a0mm");
  await page.locator('[data-key="diameter"]').hover();
  await expect(drawing).toContainText("130\u00a0mm");
  await diameter(page).fill("90");
  await diameter(page).press("Enter");
  await expect(drawing).toContainText("90\u00a0mm");
  await page.keyboard.press("Escape");
  await expect(drawing).toBeHidden();
  // A shape is shown as it was and as it is.
  await page.locator("summary", { hasText: /^Shape$/ }).click();
  const twist = page.getByRole("textbox", { name: "Twist" });
  await twist.focus();
  await expect(drawing.locator("svg > g")).toHaveCount(1);
  await twist.fill("-90");
  await twist.press("Enter");
  await expect(drawing.locator("svg > g")).toHaveCount(2);
});

test("places on the pot take filaments of their own, one by one or as a mix", async ({ page }) => {
  await open(page);
  const mix = page.locator(".mixes").getByRole("button", { name: "Running glaze" });
  await mix.click();
  await expect(facts(page).locator("span", { hasText: /^Filament changes/ })).toBeVisible();
  await expect(page.locator('[data-key="rimZone"]')).toBeVisible();
  await expect(page.locator('[data-key="zoneWaves"]')).toBeVisible();
  await expect(page.locator('[data-key="footZone"]')).toBeHidden();
  await choice(page, "Stripes", "Waves").check();
  await expect(page.locator('[data-key="stripeCount"]')).toBeVisible();
  // Another look keeps them, as it keeps the filaments.
  await page.locator(".card").nth(3).click();
  await expect(page.locator('[data-key="rimZone"]')).toBeVisible();
  // One filament leaves nothing to choose from, and says so.
  await page
    .locator(".filament-list")
    .getByRole("button", { name: /^Delete/ })
    .last()
    .click();
  await expect(choice(page, "Stripes", "Rings")).toBeDisabled();
  await ready(page);
  await expect(facts(page).locator("span", { hasText: /^Filament changes/ })).toBeHidden();
  // A mix would change the list above it.
  await expect(mix).toBeDisabled();
  await expect(mix).toHaveAttribute("title", "Add a second filament first.");
  await page.getByRole("button", { name: "Add a filament" }).click();
  await page.keyboard.press("Escape");
  await mix.click();
  await expect(page.locator(".filament-list > li")).toHaveCount(2);
  await expect(facts(page).locator("span", { hasText: /^Filament changes/ })).toBeVisible();
});

test("a spool that changes its colour shows on the pot in bands", async ({ page }) => {
  await open(page);
  const first = page.locator(".filament-list > li").first();
  await first.getByRole("button", { name: /^More about/ }).click();
  await first.getByRole("button", { name: "Rainbow" }).click();
  await expect(first.getByRole("button", { name: "Take this colour out" })).toHaveCount(6);
  await page.keyboard.press("Control+z");
  await expect(first.getByRole("button", { name: "Take this colour out" })).toHaveCount(0);
});

test("the usual pot stands out from the page, and a chosen colour stays", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  const colour = () => page.evaluate(() => document.body.style.getPropertyValue("--part"));
  const [light, dark] = ["#f4efe6", "#43484e"];
  expect(await colour()).toBe(light);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(colour).toBe(dark);
  await page.getByRole("button", { name: "Moon Jar" }).click();
  await expect(facts(page)).not.toHaveText(FIRST);
  expect(await colour()).toBe(dark);
  // What was kept opens as it was, whatever the page is by then.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(colour).toBe(light);
  await drop(
    page,
    asFile(saved({ diameter: 60, filaments: [{ colour: dark }, { colour: light }] })),
  );
  await expect.poll(colour).toBe(dark);
  await page.reload();
  await ready(page);
  expect(await colour()).toBe(dark);
  // One that was chosen stays with every page.
  await drop(page, asFile(saved({ diameter: 60, filaments: [{ colour: "#2f6f73" }] })));
  await expect.poll(colour).toBe("#2f6f73");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await colour()).toBe("#2f6f73");
});

test("a file of another program is refused, and starting again takes all back", async ({
  page,
}) => {
  await open(page);
  await drop(page, asFile('{ "format": 1, "kind": "bin", "width": 2 }'));
  await expect(page.locator("#toast")).toHaveText("This file holds no design of this program.");
  await drop(page, asFile(saved({ diameter: 60 }, 99)));
  await expect(page.locator("#toast")).toHaveText(
    "This file needs a newer version of this program.",
  );
  await expect(facts(page)).toHaveText(FIRST);
  await drop(page, asFile(saved({ diameter: 60, height: 50, glow: true })));
  await expect(page.locator("#toast")).toHaveText(/left out or changed: glow$/);
  await page.keyboard.press("Control+z");
  await expect(facts(page)).toHaveText(FIRST);
  await page.getByRole("button", { name: "Add a filament" }).click();
  await page.keyboard.type("Sky");
  await page.keyboard.press("Tab");
  await diameter(page).fill("90");
  await diameter(page).press("Enter");
  const filaments = page.locator(".filament-list > li");
  await expect(filaments).toHaveCount(3);
  await page.locator("#reset").click();
  await expect(facts(page)).toHaveText(FIRST);
  await expect(filaments).toHaveCount(2);
});

test("a surprise keeps the watering, and is undone", async ({ page }) => {
  // The same dice each time, as a few designs bring a watering of their own.
  await page.addInitScript(() => {
    let last = 7;
    Math.random = () => (last = (last * 16807) % 2147483647) / 2147483647;
  });
  await open(page);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await expect(facts(page)).toHaveText(/Parts: 2/);
  const before = await facts(page).textContent();
  await page.getByRole("button", { name: "Surprise me" }).click();
  await expect(page.locator('.card[aria-pressed="true"]')).toHaveCount(0);
  await ready(page);
  await expect(facts(page)).toHaveText(/Parts: 2/);
  await page.keyboard.press("Control+z");
  await ready(page);
  await expect(facts(page)).toHaveText(before ?? "");
});

test("a narrow vase says why it has no reservoir", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Water" }).selectOption("cup");
  await page.getByRole("button", { name: "Pear Bottle" }).click();
  await expect(page.locator("#notes")).toContainText(
    "The opening is too narrow for an insert. Left out: Reservoir. Make the pot or its outline wider.",
  );
});

test("the outline is changed with a handle, and undone", async ({ page }) => {
  await open(page);
  await page.locator("summary", { hasText: "Shape" }).click();
  const handle = page.getByRole("slider", { name: "Outline 9" });
  await expect(handle).toHaveAttribute("aria-valuenow", "84");
  const at = await handle.boundingBox();
  if (!at) throw new Error("the handle is not there");
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + 30, at.y + 4, { steps: 4 });
  await page.mouse.up();
  await expect(handle).not.toHaveAttribute("aria-valuenow", "84");
  await page.keyboard.press("Control+z");
  await expect(handle).toHaveAttribute("aria-valuenow", "84");
  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "86");
});

test("a finger pulls the outline, from beside a handle too, and still scrolls", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page);
  await page.locator("summary", { hasText: "Shape" }).tap();
  const handle = page.getByRole("slider", { name: "Outline 9" });
  await handle.scrollIntoViewIfNeeded();
  const touch = await context.newCDPSession(page);
  const drag = async (aside: number, x: number, y: number) => {
    const at = await handle.boundingBox();
    if (!at) throw new Error("the handle is not there");
    const from = { x: at.x + at.width / 2 + aside, y: at.y + at.height / 2 };
    const send = (type: "touchStart" | "touchMove" | "touchEnd", part: number) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: from.x + part * x, y: from.y + part * y }],
      });
    await send("touchStart", 0);
    for (let i = 1; i <= 10; i++) await send("touchMove", i / 10);
    await send("touchEnd", 1);
  };
  const value = async () => Number(await handle.getAttribute("aria-valuenow"));
  const first = await value();
  await drag(0, 25, 3);
  await expect.poll(value).toBeGreaterThan(first + 10);
  const wider = await value();
  // It goes as far as the finger does, and does not jump to it.
  await drag(-40, -12, 0);
  await expect.poll(value).toBeLessThan(wider - 5);
  const now = await value();
  expect(now).toBeGreaterThan(wider - 20);
  // Up and down is for the settings.
  const place = async () => (await handle.boundingBox())?.y ?? 0;
  const before = await place();
  await drag(0, 0, -90);
  await expect.poll(place).toBeLessThan(before - 30);
  expect(await value()).toBe(now);
  await context.close();
});

test("on a phone the buttons stay in the view when it becomes lower", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await expect(page.getByRole("button", { name: "Front" })).toBeHidden();
  await page.getByRole("button", { name: "Look from", exact: true }).click();
  const lefts = () =>
    page
      .locator(".looks button")
      .evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().left)));
  expect(Math.max(...(await lefts()))).toBeLessThanOrEqual(320);
  // The text below the view grows until there is room for three of them.
  await page.evaluate(() => {
    const [model, facts] = ["model", "facts"].map((id) => document.getElementById(id));
    if (!model || !facts) throw new Error("no view");
    facts.style.minHeight = `${facts.offsetHeight + model.offsetHeight - 170}px`;
  });
  await expect.poll(async () => new Set(await lefts()).size).toBe(2);
  expect(Math.max(...(await lefts()))).toBeLessThanOrEqual(320);
});

test("on a phone nothing over the view lies on anything else", async ({ page }) => {
  for (const [width, height] of [
    [360, 740],
    [780, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    const looks = page.getByRole("button", { name: "Look from", exact: true });
    if (await looks.isVisible()) await looks.click();
    expect(await covered(page, "#views label, .looks button"), `${width} x ${height}`).toEqual([]);
  }
});

test("a print bed for each filament is chosen in the menu, and kept", async ({ page }) => {
  await open(page);
  await diameter(page).fill("70");
  await diameter(page).press("Enter");
  // With several filaments in a file, a slicer has to import it.
  const importing = page.getByText(/^Filaments missing in the slicer/);
  const exported = async () => {
    await ready(page);
    await Promise.all([
      page.waitForEvent("download", { timeout: 15_000 }),
      page.getByRole("button", { name: "Export" }).click(),
    ]);
    await expect(page.getByRole("button", { name: "Export" })).toBeEnabled();
  };
  await exported();
  await expect(importing).toHaveCount(0);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("saucer");
  await page
    .getByRole("radiogroup", { name: "Saucer", exact: true })
    .getByRole("radio", { name: "Filament 2" })
    .check({ force: true });
  await ready(page);
  await expect(facts(page)).toHaveText(/Parts: 2/);
  await expect(facts(page)).not.toHaveText(/print beds/);
  await expect(importing).toHaveCount(0);
  await exported();
  await expect(importing).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("switch", { name: "A print bed for each filament" }).check();
  await expect(facts(page)).toHaveText(/Parts: 2 · on 2 print beds/);
  await page.reload();
  await expect(facts(page)).toHaveText(/Parts: 2 · on 2 print beds/);
  await exported();
  await expect(importing).toHaveCount(0);
});

test("a pattern is drawn with the brush, repeated diagonally, and taken back", async ({ page }) => {
  await open(page);
  const pattern = page.locator("#settings details", {
    has: page.getByRole("radio", { name: "Honeycomb" }),
  });
  await page.locator("#settings summary", { hasText: /^Pattern/ }).click();
  await pattern.getByRole("radio", { name: "My own" }).check({ force: true });
  await ready(page);
  const canvas = pattern.locator("canvas.drawing");
  await canvas.scrollIntoViewIfNeeded();
  const plain = await seenIn(page.locator("#view"));
  const draw = async () => {
    const box = await canvas.boundingBox();
    if (!box) throw new Error("no canvas");
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, { steps: 8 });
    await page.mouse.up();
  };
  await draw();
  await expect.poll(() => seenIn(page.locator("#view"))).not.toBe(plain);
  await ready(page);
  const once = await seenIn(page.locator("#view"));
  // A brush in the second filament makes a part of its own.
  await pattern.getByRole("radio", { name: "Filament 2" }).check({ force: true });
  await expect(facts(page)).toHaveText(/Filament changes/);
  await choice(page, "Repeat", "Diagonally around the pot").check();
  await expect(pattern.getByText("Garlands")).toBeVisible();
  await expect.poll(() => seenIn(page.locator("#view"))).not.toBe(once);
  const clear = pattern.getByRole("button", { name: "Clear" });
  await clear.click();
  await expect(clear).toBeDisabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(clear).toBeEnabled();
});

test("a design of several colours brings them, a plain one takes them back", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Porcelain" }).click();
  await expect(facts(page)).toHaveText(/Filament changes/);
  const colour = () => page.evaluate(() => document.body.style.getPropertyValue("--part"));
  const cream = await colour();
  await page.getByRole("button", { name: "Moon Jar" }).click();
  await expect(facts(page)).not.toHaveText(/Filament changes/);
  expect(await colour()).not.toBe(cream);
});

test("pots stay around one that gets another shape, and it is said what takes them away", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Four Seasons" }).click();
  await expect(facts(page)).toContainText("Parts: 5");
  const shape = page.locator("#settings details", {
    has: page.locator("summary", { hasText: /^Shape/ }),
  });
  if ((await shape.getAttribute("open")) === null) await shape.locator("summary").click();
  await shape.getByRole("radio", { name: "Star" }).check({ force: true });
  await ready(page);
  await expect(facts(page)).toContainText("Parts: 5");
  await expect(page.locator("#notes")).not.toContainText("Left out");
  await choice(page, "Place", "Hanging").check({ force: true });
  await expect(page.locator("#notes")).toContainText("Left out: Pots that join.");
  // What is left out can be taken back, and is then ruled out.
  const group = page.locator("#settings details", {
    has: page.locator("summary", { hasText: /^Pots that join/ }),
  });
  if ((await group.getAttribute("open")) === null) await group.locator("summary").click();
  const around = group.getByRole("textbox", { name: "Pots around it" });
  await around.fill("0");
  await around.press("Enter");
  await expect(page.locator("#notes")).not.toContainText("Left out: Pots that join.");
  await expect(around).toBeDisabled();
});

test("a form that is not open at the top says what it rules out, and gives it back", async ({
  page,
}) => {
  await open(page);
  await page.locator("summary", { hasText: /^Place$/ }).waitFor();
  const water = page.getByRole("combobox", { name: "Water", exact: true });
  await water.selectOption("Reservoir, soil as a wick");
  await expect(facts(page)).toContainText("reservoir");
  await choice(page, "Opening", "In the wall, under a roof").click();
  await expect(facts(page)).not.toContainText("reservoir");
  await expect(water).toHaveValue("cup");
  const used = page.locator("#settings output.used:visible", { hasText: "Closed" });
  await expect(used).toBeVisible();
  await expect(choice(page, "Place", "Hanging")).toBeDisabled();
  await expect(page.locator('[data-key="windowLow"]')).toBeVisible();
  await expect(page.locator('[data-key="armGap"]')).toBeHidden();
  await choice(page, "Opening", "At the ends of arms").click();
  await expect(water).toBeDisabled();
  await expect(choice(page, "Legs", "Piece of wood")).toBeDisabled();
  await expect(page.locator('[data-key="armGap"]')).toBeVisible();
  // As many heights as there are arms after the first.
  await expect(page.locator('[data-key="armLow"]')).toBeVisible();
  await expect(page.locator('[data-key="armLow3"]')).toBeHidden();
  const arms = page.locator('[data-key="armCount"] input');
  await arms.fill("4");
  await arms.press("Enter");
  await expect(page.locator('[data-key="armLow4"]')).toBeVisible();
  await expect(page.locator('[data-key="armLow5"]')).toBeHidden();
  await choice(page, "Opening", "At the top").click();
  await expect(water).toHaveValue("cup");
  await expect(facts(page)).toContainText("reservoir");
  await expect(choice(page, "Place", "Hanging")).toBeEnabled();
});

test("a picture that is new goes below the opening of a pot with a roof", async ({ page }) => {
  await open(page);
  await page.locator('.card[data-name="Early Bird"]').click();
  await expect(facts(page)).toContainText("155");
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const text = page.getByRole("textbox", { name: "Text", exact: true });
  await text.fill("Egg");
  await text.press("Enter");
  const up = page.locator('[data-key="text.up"] input[type=range]');
  await expect.poll(async () => Number(await up.inputValue())).toBeLessThan(30);
});

test("a tray wraps around a pot with a reservoir, and a design that has one keeps it", async ({
  page,
}) => {
  await open(page);
  const water = page.getByRole("combobox", { name: "Water", exact: true });
  const row = (key: string) => page.locator(`[data-key="${key}"]:visible`);
  await expect(row("wrapFlare")).toHaveCount(0);
  await water.selectOption("Reservoir, soil as a wick");
  await expect(facts(page)).toContainText("Parts: 6");
  await page.getByRole("switch", { name: "Wrap-around tray" }).check();
  await expect(facts(page)).toContainText("Parts: 7");
  await choice(page, "Its edge", "Waves").click();
  await expect(row("wrapWaves")).toBeVisible();
  await choice(page, "Its edge", "Straight").click();
  await expect(row("wrapWaves")).toHaveCount(0);
  await expect(row("wrapLow")).toHaveCount(0);
  await page.getByRole("switch", { name: "Wrap-around tray" }).uncheck();
  await page.locator('.card[data-name="Undertow"]').click();
  await expect(water).toHaveValue("cup");
  await expect(page.getByRole("switch", { name: "Wrap-around tray" })).toBeChecked();
});

test("the float can be one to fill, with a lid of its own", async ({ page }) => {
  await open(page);
  const fill = page.getByRole("radio", { name: "To fill with cork or foam", exact: true });
  await expect(fill).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Water", exact: true })
    .selectOption("Reservoir, soil as a wick");
  await expect(facts(page)).toContainText("Parts: 6");
  await fill.click();
  await expect(facts(page)).toContainText("Parts: 7");
  // So large is the room in it.
  await expect(page.locator("output.used", { hasText: /mm × .*mm × .*mm/ })).toBeVisible();
});

test("arches are only for a pot that stands", async ({ page }) => {
  await open(page);
  await page.locator('.card[data-name="Plus One"]').click();
  await expect(facts(page)).toContainText("Parts: 2");
  await expect(page.locator('[data-key="innerUp"]')).toBeAttached();
  await choice(page, "Place", "Hanging").click();
  await expect(page.locator("#notes")).toContainText("Only a pot that stands can have arches.");
});

test("a cup at the foot is one part with the pot, and openings can be closed behind", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("combobox", { name: "Water", exact: true })
    .selectOption("Cup at the foot, in one piece");
  await ready(page);
  await expect(facts(page)).toContainText("reservoir");
  await expect(facts(page)).not.toContainText("Parts:");
  await expect(page.locator('[data-key="moatHigh"]')).toBeVisible();
  const openings = page.locator("details", { has: page.locator('[data-key="openSkin"]') });
  await openings.locator("summary").click();
  await expect(page.locator('[data-key="openSkin"]')).toBeHidden();
  await openings.getByRole("radio", { name: "Circles" }).check({ force: true });
  await page.locator('[data-key="openSkin"]').getByRole("textbox").fill("100");
  await page.keyboard.press("Enter");
  await ready(page);
  await expect(page.locator("#notes")).not.toContainText("Left out");
});

test("pots join into a group that may be larger than the bed", async ({ page }) => {
  await open(page);
  const group = page.locator("#settings details", {
    has: page.locator("summary", { hasText: /^Pots that join/ }),
  });
  await group.locator("summary").click();
  await page.getByRole("button", { name: "Terracotta" }).click();
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("none");
  const others = group.getByRole("combobox", { name: "Watering of the others" });
  await expect(others).toBeHidden();
  const around = group.getByRole("textbox", { name: "Pots around it" });
  await around.fill("6");
  await around.press("Enter");
  await expect(facts(page)).toHaveText(/together \d{3} × \d{3}\smm/);
  await expect(facts(page)).toHaveText(/together .* Parts: 7 /);
  await expect(facts(page)).not.toContainText("does not fit");
  // They have a watering of their own, whatever the one in the middle has.
  await others.selectOption("saucer");
  await expect(facts(page)).toHaveText(/ Parts: 13 /);
  await others.selectOption("none");
  await expect(facts(page)).toHaveText(/ Parts: 7 /);
  const fit = group.getByRole("button", { name: "Save fit test" });
  const [test] = await Promise.all([page.waitForEvent("download"), fit.click()]);
  expect(test.suggestedFilename()).toBe("Potsblitz fit test.3mf");
  await expect(fit).toBeEnabled();
  await around.fill("0");
  await around.press("Enter");
  await expect(fit).toBeHidden();
});

test("a hanging pot says what it carries, and warns when that is too much", async ({ page }) => {
  await open(page);
  await expect(facts(page)).not.toContainText("wet soil");
  const material = page.getByRole("combobox", { name: "Material" });
  await expect(material).toHaveValue("petg");
  await expect(facts(page)).toContainText("g PETG");
  await choice(page, "Place", "Hanging").check();
  // How many cords, and how strong their holes are, is chosen right below.
  const holes = page.getByRole("textbox", { name: "Number of holes" });
  await holes.fill("4");
  await holes.press("Enter");
  await expect(page.getByRole("switch", { name: "Strengthen the holes" })).toBeVisible();
  await expect(facts(page)).toContainText(/wet soil about [\d.]+ kg\. In PETG likely safe up to/);
  await expect(page.locator("#notes")).not.toContainText("PLA");
  await material.selectOption("pla");
  await expect(page.locator("#notes")).toContainText("PLA gets soft in the sun");
  await material.selectOption("asa");
  await expect(facts(page)).toContainText("In ASA likely safe up to");
  await expect(page.locator("#notes")).not.toContainText("PLA");
  await diameter(page).fill("400");
  await diameter(page).press("Enter");
  await expect(
    page.locator("#notes .failed", { hasText: "Full of wet soil it may break" }),
  ).toBeVisible();
  await page.reload();
  await expect(material).toHaveValue("asa");
  await page.locator("#reset").click();
  await expect(material).toHaveValue("petg");
});

test("nothing is wider than a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  expect(await tooWide(page)).toBe(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("de");
  await ready(page);
  expect(await tooWide(page)).toBe(0);
});

/** A red balloon on white, drawn here. */
const BALLOON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="100" height="140">
  <rect width="100" height="140" fill="#fff"/><path d="M50 95L46 135" stroke="#222" stroke-width="5"/>
  <ellipse cx="50" cy="50" rx="38" ry="46" fill="#d22"/><circle cx="36" cy="34" r="10" fill="#fc4"/></svg>`;

test("a picture and a text go on the pot, and into parts of their own", async ({ page }) => {
  await open(page);
  for (const name of ["Picture", "Text"])
    await page.locator("summary", { hasText: new RegExp(`^${name}$`) }).click();
  const picture = page.locator("details", { has: page.getByText("Choose a picture…") });
  await expect(picture.getByRole("radio", { name: "Raised" })).toBeHidden();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Choose a picture…" }).click(),
  ]);
  await chooser.setFiles({
    name: "balloon.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(BALLOON),
  });
  await expect(picture.getByRole("radio", { name: "Raised" })).toBeChecked();
  await picture.getByRole("combobox", { name: "Turn it into" }).selectOption("colours");
  await expect(facts(page)).toHaveText(/Filament changes/);
  await page.getByRole("textbox", { name: "Text" }).fill("Up!");
  await page.getByRole("textbox", { name: "Text" }).press("Enter");
  const text = page.locator("details", { has: page.getByRole("textbox", { name: "Text" }) });
  await text.getByRole("radio", { name: "Engraved" }).check({ force: true });
  await expect(text.getByText("Flush", { exact: true })).toBeVisible();
  await expect(facts(page)).toHaveText(/Filament changes/);
  await ready(page);
  const [file] = await Promise.all([
    // Half a million triangles take their time.
    page.waitForEvent("download", { timeout: 15_000 }),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("Potsblitz Pinstripe.3mf");
  // Another design keeps them, a new visit too.
  await page.getByRole("button", { name: "Terracotta" }).click();
  await expect(facts(page)).toHaveText(/× 120\smm .*Filament changes/);
  await page.reload();
  await expect(facts(page)).toHaveText(/× 120\smm .*Filament changes/);
});

test("letters that a font lacks are told, as they would be printed as frames", async ({ page }) => {
  await open(page);
  const text = page.locator("#settings details", {
    has: page.locator("summary", { hasText: /^Text/ }),
  });
  await text.locator("summary").click();
  const field = text.getByRole("textbox", { name: "Text", exact: true });
  const notes = page.locator("#notes");
  await field.fill("Łódź");
  await field.press("Enter");
  await expect(notes).toContainText("has letters that this font lacks: Ł ź");
  await field.fill("Ficus");
  await field.press("Enter");
  await expect(notes).not.toContainText("lacks");
});

test("a text is dragged to its place on the wall, and pulled to its size", async ({ page }) => {
  await open(page);
  // Slim enough that all of its wall is seen at once.
  await diameter(page).fill("75");
  await diameter(page).press("Enter");
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const group = page.locator("details", { has: page.getByRole("textbox", { name: "Text" }) });
  const wall = group.locator(".flat .strip");
  await expect(wall).toBeHidden();
  await group.getByRole("textbox", { name: "Text" }).fill("Fern");
  await group.getByRole("textbox", { name: "Text" }).press("Enter");
  await expect(wall).toBeVisible();
  const number = (name: string) => group.getByRole("textbox", { name, exact: true });
  await expect(number("Position around")).toHaveValue("0");
  const grip = group.locator(".grip:visible");
  const drag = async (what: typeof grip, x: number, y: number) => {
    const at = await what.boundingBox();
    if (!at) throw new Error("nothing to take");
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2 + x, at.y + at.height / 2 + y, { steps: 5 });
    await page.mouse.up();
  };
  await wall.scrollIntoViewIfNeeded();
  const { width, height } = (await wall.boundingBox()) ?? { width: 0, height: 0 };
  await drag(grip, width / 8, 0.3 * height);
  await expect(number("Position around")).toHaveValue("45");
  await expect(number("Position in height")).toHaveValue("50");
  // Near the side it goes there, and around the back it is seen at both ends.
  await drag(grip, width / 8 + 2, 0);
  await expect(number("Position around")).toHaveValue("90");
  await drag(grip, width / 4 + 1, 0);
  await expect(number("Position around")).toHaveValue("-180");
  await expect(grip).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(number("Position around")).toHaveValue("90");
  const size = Number(await number("Height").inputValue());
  await drag(group.locator(".handle:visible").first(), -14, -14);
  await expect.poll(async () => Number(await number("Height").inputValue())).toBeGreaterThan(size);
  await expect(number("Position around")).toHaveValue("90");
});

test("a text on a low pot is seen, and dragged around it", async ({ page }) => {
  await open(page);
  const said = page.getByText("Done. Undo brings your design back.");
  await page.locator('[data-name="Bonsai Tray"]').click();
  await expect(facts(page)).toHaveText(/190 × 190/);
  // Nothing of one's own was lost by that.
  await expect(said).toBeHidden();
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  const group = page.locator("details", { has: input });
  await input.fill("Fern");
  await input.press("Enter");
  await expect(group.getByRole("radio", { name: "Raised" })).toBeChecked();
  const wall = group.locator(".flat .strip");
  await wall.scrollIntoViewIfNeeded();
  const at = await wall.boundingBox();
  const grip = await group.locator(".grip:visible").boundingBox();
  if (!at || !grip) throw new Error("no wall");
  expect(at.height).toBeGreaterThanOrEqual(119);
  // Held at the end, the wall goes along.
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width - 10, grip.y + grip.height / 2, { steps: 5 });
  await expect(group.locator(".says", { hasText: /^90°$/ })).toBeVisible();
  await page.mouse.up();
  const around = group.getByRole("textbox", { name: "Position around" });
  await expect.poll(async () => Number(await around.inputValue())).toBeGreaterThan(60);
  // More than there is room for is told.
  const height = group.getByRole("textbox", { name: "Height", exact: true });
  await height.fill("200");
  await height.press("Enter");
  await expect(group.locator('[data-key="text.size"] output')).toHaveText(/^\d+\smm$/);
  // Now there is something of one's own.
  await page.getByRole("textbox", { name: "Diameter", exact: true }).fill("150");
  await page.getByRole("textbox", { name: "Diameter", exact: true }).press("Enter");
  await page.locator('[data-name="Terracotta"]').click();
  await expect(said).toBeVisible();
});

test("quick strokes and pulls are taken back one by one", async ({ page }) => {
  await open(page);
  await page.locator("#settings summary", { hasText: /^Shape$/ }).click();
  await page.locator("#settings summary", { hasText: /^Pattern$/ }).click();
  await page.getByRole("radio", { name: "My own" }).check({ force: true });
  await ready(page);
  const undo = page.getByRole("button", { name: "Undo" });
  const clear = page.getByRole("button", { name: "Clear" });
  const canvas = page.locator("canvas.drawing");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  for (const y of [0.4, 0.6]) {
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * y, { steps: 3 });
    await page.mouse.up();
  }
  await clear.click();
  await expect(clear).toBeDisabled();
  // Back come both strokes, then only the first, then none.
  await undo.click();
  await expect(clear).toBeEnabled();
  await undo.click();
  await expect(clear).toBeEnabled();
  await undo.click();
  await expect(clear).toBeDisabled();
  const value = (n: number) =>
    page.getByRole("slider", { name: `Outline ${n}`, exact: true }).getAttribute("aria-valuenow");
  const before = [await value(3), await value(7)];
  for (const n of [3, 7]) {
    const dot = page.getByRole("slider", { name: `Outline ${n}`, exact: true });
    await dot.scrollIntoViewIfNeeded();
    // It is drawn anew when a pot is ready, and has no place in that moment.
    await expect.poll(() => dot.boundingBox()).not.toBeNull();
    const at = await dot.boundingBox();
    if (!at) throw new Error("no dot");
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x - 12, at.y + at.height / 2, { steps: 2 });
    await page.mouse.up();
  }
  await expect.poll(() => value(7)).not.toBe(before[1]);
  await undo.click();
  await expect.poll(() => value(7)).toBe(before[1]);
  expect(await value(3)).not.toBe(before[0]);
});

test("a text behind a low pot stays on the drawing when the pot grows and shrinks", async ({
  page,
}) => {
  const text = { ...NO_TEXT, what: "Fern", around: 180 };
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).click();
  await drop(page, asFile(saved({ diameter: 190, height: 48, text })));
  const grip = page.locator(".flat .grip:visible");
  const tall = page
    .locator("details", { has: page.locator(".to-printer") })
    .getByRole("textbox", { name: "Height", exact: true });
  for (const height of ["400", "48"]) {
    await expect(grip.first()).toBeVisible();
    await tall.fill(height);
    await tall.press("Enter");
    await expect(facts(page)).toHaveText(new RegExp(`× ${height}\\smm`));
  }
  await expect(grip.first()).toBeVisible();
});

test("a first visit is led to the printer, once", async ({ page }) => {
  expect(await firstVisitFaults(page, () => visit(page))).toEqual([]);
});

test("a pot that is built meanwhile takes nothing out of the hand", async ({ page }) => {
  await open(page);
  await page.locator("summary", { hasText: /^Shape$/ }).click();
  const dot = (n: number) => page.getByRole("slider", { name: `Outline ${n}`, exact: true });
  const value = async (n: number) => Number(await dot(n).getAttribute("aria-valuenow"));
  const down = async (n: number) => {
    const at = await dot(n).boundingBox();
    if (!at) throw new Error("no dot");
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x - 6, at.y + at.height / 2, { steps: 2 });
    return at;
  };
  await dot(5).scrollIntoViewIfNeeded();
  const before = await value(7);
  await down(3);
  await page.mouse.up();
  const at = await down(7);
  await ready(page);
  await page.mouse.move(at.x - 15, at.y + at.height / 2, { steps: 3 });
  await page.mouse.up();
  await expect.poll(() => value(7)).toBeLessThan(before - 8);
  // Nor what is typed, here nothing.
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  await input.fill("Hello");
  await input.press("Enter");
  await input.fill("");
  await ready(page);
  await expect(input).toHaveValue("");
  await input.blur();
  await expect(page.locator(".flat:visible")).toHaveCount(0);
});

test("the wall stands still once two fingers have left it", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).tap();
  const text = { ...NO_TEXT, what: "Fern", times: 8, size: 10 };
  await drop(page, asFile(saved({ diameter: 190, height: 48, text })));
  const grips = page.locator(".flat .grip:visible");
  await expect(grips.nth(1)).toBeVisible();
  await grips.nth(1).scrollIntoViewIfNeeded();
  const strip = await page.locator(".flat:visible .strip").boundingBox();
  const boxes = await grips.evaluateAll((all) => all.map((e) => e.getBoundingClientRect().x + 20));
  if (!strip) throw new Error("no wall");
  const inside = boxes.filter((x) => x > strip.x + 40 && x < strip.x + strip.width - 40);
  const [one = 0, two = 0] = [inside[0], inside.at(-1)];
  expect(two).toBeGreaterThan(one);
  const grip = await grips.nth(1).boundingBox();
  const y = (grip?.y ?? 0) + (grip?.height ?? 0) / 2;
  const touch = await context.newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, id]) => ({ x, y, id })),
    });
  const end = strip.x + strip.width - 8;
  await send("touchStart", [[one, 1]]);
  await send("touchStart", [
    [one, 1],
    [two, 2],
  ]);
  await send("touchMove", [
    [one + 6, 1],
    [end, 2],
  ]);
  // The first finger leaves, then the second.
  await send("touchMove", [[end, 2]]);
  await send("touchEnd", []);
  const lefts = () =>
    page.locator(".flat:visible .says").evaluateAll((all) => all.map((e) => e.style.left).join());
  await ready(page);
  const still = await lefts();
  await page.waitForTimeout(300);
  expect(await lefts()).toBe(still);
  await context.close();
});

test("settings say what is really used, and why they do nothing", async ({ page }) => {
  await open(page);
  await page.locator("summary", { hasText: /^Shape$/ }).click();
  await drop(page, asFile(saved({ section: "polygon", sides: 2, use: "wall", solid: true })));
  await expect(choice(page, "Legs", "Splayed")).toBeDisabled();
  await expect(page.locator('[data-key="sides"] output')).toHaveText("3");
});

test("a new text begins in a filament of its own, unless the printer changes none", async ({
  page,
}) => {
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  const group = page.locator("details", { has: input });
  const filament = (name: string) =>
    group
      .getByRole("radiogroup", { name: "Filament", exact: true })
      .getByRole("radio", { name, exact: true });
  const type = async (text: string) => {
    await input.fill(text);
    await input.press("Enter");
  };
  await type("Fern");
  await expect(facts(page)).toHaveText(/Filament changes/);
  await expect(filament("Filament 2")).toBeChecked();
  // What is chosen then stays, with another text too.
  await filament("As the pot").check({ force: true });
  await type("Moss");
  await expect(filament("As the pot")).toBeChecked();
  await expect(group.getByRole("radio", { name: "Raised" })).toBeChecked();
  await type("");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("switch", { name: "Changes filaments by itself" }).uncheck();
  await expect(page.getByRole("switch", { name: "A print bed for each filament" })).toBeChecked();
  await page.keyboard.press("Escape");
  await type("Fern");
  await expect(filament("As the pot")).toBeChecked();
  await expect(facts(page)).not.toHaveText(/Filament changes/);
  // Asked for it comes, and says what it takes.
  await filament("Filament 2").check({ force: true });
  await expect(facts(page)).toHaveText(/Filament changes by hand: about \d+/);
});

test("one press puts a pot into one filament, and what was flush is still seen", async ({
  page,
}) => {
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  const group = page.locator("details", { has: input });
  await input.fill("Fern");
  await input.press("Enter");
  await group.getByRole("radio", { name: "Engraved" }).check({ force: true });
  await page.locator(".mixes").getByRole("button", { name: "Running glaze" }).click();
  await ready(page);
  await facts(page).getByRole("button", { name: "One filament" }).click();
  await expect(page.locator("#toast")).toHaveText("Done. Undo brings your design back.");
  await expect(facts(page)).not.toHaveText(/Filament changes/);
  await expect(group.getByText("Engraved", { exact: true })).toBeVisible();
  await expect(group.getByRole("radio", { name: "As the pot" })).toBeChecked();
  await page.keyboard.press("Control+z");
  await expect(facts(page)).toHaveText(/Filament changes/);
  await expect(group.getByText("Flush", { exact: true })).toBeVisible();
});

test("the last filament can go, and the usual ones come back", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page);
  const list = page.getByRole("group", { name: "Filaments in the printer" });
  const colours = () =>
    list
      .locator("input[type=color]")
      .evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value));
  const remove = list.getByRole("button", { name: /^Delete/ });
  await page.locator(".mixes").getByRole("button", { name: "Rings" }).click();
  await remove.first().click();
  await expect(remove).toHaveCount(1);
  await remove.first().click();
  await expect(page.locator("#toast")).toHaveText(
    "The usual filaments are back. Undo brings yours back.",
  );
  await expect(remove).toHaveCount(2);
  expect(await colours()).toEqual(["#f4efe6", "#43484e"]);
  await expect(choice(page, "Stripes", "None")).toBeChecked();
  await choice(page, "Stripes", "Rings").check();
  await expect(facts(page)).toHaveText(/Filament changes/);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(remove).toHaveCount(1);
  expect(await colours()).toEqual(["#43484e"]);
});

test("untouched filaments go with the page at the next visit, those of a file never", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const first = page.locator(".filament-list input[type=color]").first();
  const undo = page.getByRole("button", { name: "Undo" });
  await diameter(page).fill("90");
  await diameter(page).press("Enter");
  await expect(first).toHaveValue("#43484e");
  await ready(page);
  // Nobody is there when it gets dark.
  await page.goto("about:blank");
  await page.emulateMedia({ colorScheme: "dark" });
  await visit(page);
  await expect(first).toHaveValue("#f4efe6");
  await expect(diameter(page)).toHaveValue("90");
  await expect(undo).toBeDisabled();
  const filaments = ["#43484e", "#f4efe6"].map((colour) => ({ colour }));
  await drop(page, asFile(saved({ diameter: 70, filaments })));
  await expect(first).toHaveValue("#43484e");
  await page.reload();
  await expect(diameter(page)).toHaveValue("70");
  await expect(first).toHaveValue("#43484e");
});

test("filaments that somebody chose stay, also where a page would begin with them", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const list = page.getByRole("group", { name: "Filaments in the printer" });
  const colours = page.locator(".filament-list input[type=color]");
  await list
    .getByRole("button", { name: /^Delete/ })
    .first()
    .click();
  await list.getByRole("button", { name: "Add a filament" }).click();
  await page.keyboard.press("Escape");
  await colours.nth(1).fill("#43484e");
  await expect(colours.first()).toHaveValue("#f4efe6");
  await ready(page);
  await page.reload();
  await ready(page);
  await expect(colours.nth(1)).toHaveValue("#43484e");
  await expect(colours.first()).toHaveValue("#f4efe6");
});

test("undo leaves the filaments of a file, and has untouched ones follow again", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const first = page.locator(".filament-list input[type=color]").first();
  const undo = page.getByRole("button", { name: "Undo" });
  const filaments = ["#f4efe6", "#43484e"].map((colour) => ({ colour }));
  await drop(page, asFile(saved({ diameter: 70, filaments })));
  await expect(first).toHaveValue("#f4efe6");
  await page.getByRole("button", { name: "Reset to standard settings" }).click();
  await expect(first).toHaveValue("#43484e");
  await undo.click();
  await expect(diameter(page)).toHaveValue("70");
  await expect(first).toHaveValue("#f4efe6");
  await undo.click();
  await expect(facts(page)).toHaveText(FIRST);
  await expect(first).toHaveValue("#43484e");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(first).toHaveValue("#f4efe6");
});

for (const [whose, usual] of [
  ["usual filaments goes with the page", true],
  ["those of a file without any stays", false],
] as const)
  test(`work of version 1.0 in ${whose}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page);
    const first = page.locator(".filament-list input[type=color]").first();
    if (usual) {
      await diameter(page).fill("90");
      await diameter(page).press("Enter");
    } else await drop(page, asFile(saved({ diameter: 90 })));
    await expect(diameter(page)).toHaveValue("90");
    await ready(page);
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          const ask = indexedDB.open("Potsblitz", 1);
          ask.onsuccess = () => {
            const t = ask.result.transaction("work", "readwrite");
            const all = t.objectStore("work").getAllKeys();
            // Only the design itself was kept then.
            all.onsuccess = () => {
              for (const key of all.result) if (key !== "design") t.objectStore("work").delete(key);
            };
            t.oncomplete = () => {
              ask.result.close();
              done();
            };
          };
        }),
    );
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("about:blank");
    await visit(page);
    await expect(diameter(page)).toHaveValue("90");
    await expect(first).toHaveValue(usual ? "#f4efe6" : "#c4694a");
  });

test("the usual colours in a file stay when a design with its own is chosen", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const first = page.locator(".filament-list input[type=color]").first();
  const filaments = ["#43484e", "#f4efe6"].map((colour) => ({ colour }));
  await drop(page, asFile(saved({ diameter: 70, filaments })));
  await expect(diameter(page)).toHaveValue("70");
  await page.getByRole("button", { name: "Porcelain" }).click();
  await expect(diameter(page)).not.toHaveValue("70");
  await expect(first).toHaveValue("#43484e");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(first).toHaveValue("#43484e");
});

test("two filaments coloured at once come back one by one", async ({ page }) => {
  await open(page);
  const colours = page.locator(".filament-list input[type=color]");
  await colours.evaluateAll((all) => {
    for (const [i, e] of (all as HTMLInputElement[]).entries()) {
      e.value = ["#aa0000", "#00aa00"][i] ?? "";
      e.dispatchEvent(new Event("input", { bubbles: true }));
      e.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await expect(colours.nth(1)).toHaveValue("#00aa00");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(colours.nth(1)).not.toHaveValue("#00aa00");
  await expect(colours.first()).toHaveValue("#aa0000");
});

test("a deleted filament takes its stripes with it and engraves its flush text", async ({
  page,
}) => {
  await open(page);
  const filaments = ["#43484e", "#f4efe6", "#aa0000"].map((colour) => ({ colour }));
  const text = { what: "Fern", look: "inlay" };
  const wears = { text: 2, stripes: 2 };
  await drop(
    page,
    asFile(saved({ ...{ diameter: 70, filaments, text, wears }, stripes: "rings" })),
  );
  await expect(facts(page)).toHaveText(/Filament changes/);
  await page
    .getByRole("button", { name: /^Delete/ })
    .last()
    .click();
  await expect(page.locator(".filament-list > li")).toHaveCount(2);
  await ready(page);
  await expect(facts(page)).not.toHaveText(/Filament changes/);
  await expect(choice(page, "Stripes", "None")).toBeChecked();
  await page.locator("summary", { hasText: /^Text/ }).click();
  const group = page.locator("details", { has: page.locator("summary", { hasText: /^Text/ }) });
  await expect(group.getByText("Flush", { exact: true })).toBeHidden();
  await expect(group.getByText("Engraved", { exact: true })).toBeVisible();
});

test("the page also starts where the browser keeps nothing", async ({ page }) => {
  drawsAll(page);
  await keepsNothing(page);
  await visit(page);
  await expect(facts(page)).toHaveText(/×/);
});

test("what one draws is in a filament of its own", async ({ page }) => {
  await open(page);
  await page.locator("summary", { hasText: /^Pattern$/ }).click();
  await page.getByRole("radio", { name: "My own" }).check({ force: true });
  const pattern = page
    .getByRole("radiogroup", { name: "Pattern", exact: true })
    .getByRole("radio", { name: "Filament 2" });
  await expect(pattern).toBeChecked();
  // Where nothing was drawn, it leaves nothing behind.
  await page.getByRole("radio", { name: "Honeycomb" }).first().check({ force: true });
  await expect(pattern).not.toBeChecked();
  await expect(facts(page)).not.toHaveText(/Filament changes/);
  // What somebody chose meanwhile stays.
  await page.getByRole("radio", { name: "My own" }).check({ force: true });
  await expect(pattern).toBeChecked();
  await page.getByRole("switch", { name: "Flush in the wall" }).check();
  await page.getByRole("radio", { name: "Honeycomb" }).first().check({ force: true });
  await expect(pattern).toBeChecked();
  await expect(page.getByRole("switch", { name: "Flush in the wall" })).toBeChecked();
});

test("trying a drawing leaves the filaments of a design chosen since", async ({ page }) => {
  await open(page);
  await page.locator("summary", { hasText: /^Pattern$/ }).click();
  const own = page.getByRole("radio", { name: "My own" });
  const pattern = page
    .getByRole("radiogroup", { name: "Pattern", exact: true })
    .getByRole("radio", { name: "Filament 2" });
  await own.check({ force: true });
  await expect(pattern).toBeChecked();
  await page.getByRole("button", { name: "Ivy League" }).click();
  await expect(own).not.toBeChecked();
  await expect(pattern).toBeChecked();
  await own.check({ force: true });
  await page.getByRole("radio", { name: "Honeycomb" }).first().check({ force: true });
  await expect(own).not.toBeChecked();
  await expect(pattern).toBeChecked();
});

test("a new text on a pattern in the other filament is as the pot until there is a third", async ({
  page,
}) => {
  await open(page);
  await page.locator("summary", { hasText: /^Pattern$/ }).click();
  await page.getByRole("radio", { name: "Honeycomb" }).first().check({ force: true });
  await page.locator(".mixes").getByRole("button", { name: "Two-tone pattern" }).click();
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  await input.fill("Fern");
  await input.press("Enter");
  const group = page.locator("details", { has: input });
  await expect(group.getByRole("radio", { name: "As the pot" })).toBeChecked();
  await expect(group.getByRole("radio", { name: "Raised" })).toBeChecked();
  await input.fill("");
  await input.press("Enter");
  await page.getByRole("button", { name: "Add a filament" }).click();
  await page.keyboard.press("Escape");
  await input.fill("Fern");
  await input.press("Enter");
  await expect(group.getByRole("radio", { name: "Filament 3" })).toBeChecked();
});

test("the dice give one filament where the printer changes none, and leave a text its own", async ({
  page,
}) => {
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).click();
  const input = page.getByRole("textbox", { name: "Text" });
  await input.fill("Fern");
  await input.press("Enter");
  await page.locator(".mixes").getByRole("button", { name: "Checks" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("switch", { name: "Changes filaments by itself" }).uncheck();
  await page.keyboard.press("Escape");
  const text = page
    .locator("details", { has: input })
    .getByRole("radiogroup", { name: "Filament", exact: true });
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Surprise me" }).click();
    await ready(page);
    await expect(choice(page, "Stripes", "None")).toBeChecked();
    for (const place of ["Pattern", "Rim", "Foot", "Inside"])
      await expect(
        page
          .getByRole("radiogroup", { name: place, exact: true })
          .getByRole("radio", { name: "As the pot" }),
      ).toBeChecked();
    await expect(text.getByRole("radio", { name: "As the pot" })).not.toBeChecked();
  }
});

for (const [locale, unit] of [
  ["en-US", "in"],
  ["en-GB", "mm"],
] as const)
  test(`a first visit from ${locale} begins in ${unit}`, async ({ browser }) => {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await visit(page);
    const said = new RegExp(`\\d\\s${unit}( |$)`);
    await expect(facts(page).locator("span").first()).toHaveText(said);
    await page.reload();
    await expect(facts(page).locator("span").first()).toHaveText(said);
    await context.close();
  });

test("a finger moves a text on the wall, and scrolls beside it", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await open(page);
  await page.locator("summary", { hasText: /^Text$/ }).tap();
  const input = page.getByRole("textbox", { name: "Text" });
  await input.fill("Fern");
  await input.press("Enter");
  const wall = page.locator(".flat:visible .strip");
  await wall.scrollIntoViewIfNeeded();
  const touch = await context.newCDPSession(page);
  const drag = async (part: number, x: number, y: number) => {
    const at = await wall.boundingBox();
    const grip = await page.locator(".flat .grip:visible").boundingBox();
    if (!at || !grip) throw new Error("no wall");
    const from = { x: at.x + part * at.width, y: grip.y + grip.height / 2 };
    const send = (type: "touchStart" | "touchMove" | "touchEnd", n: number) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: from.x + n * x, y: from.y + n * y }],
      });
    await send("touchStart", 0);
    for (let i = 1; i <= 10; i++) await send("touchMove", i / 10);
    await send("touchEnd", 1);
  };
  const group = page.locator("details", { has: input });
  const up = group.getByRole("textbox", { name: "Position in height" });
  await expect(up).toHaveValue("80");
  await drag(0.5, 0, 30);
  await expect.poll(async () => Number(await up.inputValue())).toBeLessThan(70);
  const [now, before] = [await up.inputValue(), (await wall.boundingBox())?.y ?? 0];
  await drag(0.08, 0, -80);
  await expect.poll(async () => (await wall.boundingBox())?.y ?? 0).toBeLessThan(before - 30);
  await expect(up).toHaveValue(now);
  await context.close();
});

test("trays, legs, openings and grooves become parts, and say when they do nothing", async ({
  page,
}) => {
  await open(page);
  for (const name of ["Openings", "Grooves for filament"])
    await page.locator("summary", { hasText: new RegExp(`^${name}$`) }).click();
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("tray");
  await ready(page);
  await expect(facts(page)).toHaveText(/Parts: 2/);
  await choice(page, "Legs", "Splayed").check();
  await ready(page);
  await expect(facts(page)).toHaveText(/Parts: 4/);
  const openings = page.locator("details", { has: page.getByText("Bars between them") });
  // What only openings need comes with them.
  await expect(openings.getByText("Bars between them")).toBeHidden();
  await openings.getByRole("radio", { name: "Honeycomb" }).check();
  await ready(page);
  await expect(openings.getByText("Bars between them")).toBeVisible();
  await expect(facts(page)).toHaveText(/Parts: 5/);
  await page.getByRole("combobox", { name: "Water", exact: true }).selectOption("tubes");
  await ready(page);
  await expect(openings.getByRole("radio", { name: "Honeycomb" })).toBeDisabled();
  await expect(page.getByRole("textbox", { name: "Number of tubes" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Water level" })).toBeHidden();
});

test("on a phone the header is one line, and a finger on the cards moves the settings", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    locale: "de-DE",
  });
  const page = await context.newPage();
  await open(page);
  expect((await page.locator("header").boundingBox())?.height).toBeLessThan(64);
  await expect(page.getByRole("button", { name: "Speichern" })).toBeVisible();
  // On a low phone the buttons take two columns, and nothing lies on anything.
  await page.setViewportSize({ width: 360, height: 640 });
  await page.locator(".looks button").first().click();
  const places = await page
    .locator("#views label, .looks button")
    .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(places).toHaveLength(10);
  for (const [i, a] of places.entries())
    for (const b of places.slice(i + 1))
      expect(
        a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top || b.bottom <= a.top,
      ).toBe(true);
  await page.setViewportSize({ width: 360, height: 740 });
  // The chosen design is in sight, and the cards go on to the side only.
  await expect(page.locator('.card[aria-pressed="true"]')).toBeInViewport({ ratio: 0.9 });
  const cards = await page
    .locator(".cards")
    .evaluate((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]);
  expect(cards[0]).toBeLessThanOrEqual(0);
  expect(cards[1]).toBeGreaterThan(1000);
  await context.close();
});

test("lengths are in inches for those who want them, in files never", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#unit").getByText("in", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(facts(page)).toHaveText(/× 5\.51\sin/);
  await diameter(page).fill("4 1/2");
  await diameter(page).press("Enter");
  await expect(diameter(page)).toHaveValue("4.5");
  const [saved] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save", exact: true }).click(),
  ]);
  const kept = JSON.parse(readFileSync(await saved.path(), "utf8")) as object;
  expect(JSON.stringify(kept)).toContain('"diameter":114.3');
  await page.reload();
  await expect(facts(page)).toHaveText(/\sin/);
});

test("the designs are one stop for Tab, and the arrow keys go through them", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Surprise me" }).focus();
  await page.keyboard.press("Tab");
  const focused = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.name);
  expect(await focused()).toBe("Pinstripe");
  await page.keyboard.press("ArrowRight");
  expect(await focused()).not.toBe("Pinstripe");
  await page.keyboard.press("Tab");
  expect(await focused()).toBeUndefined();
});

test("on a phone the settings fold away and come back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await open(page);
  const height = async () => (await page.locator("#view").boundingBox())?.height ?? 0;
  const before = await height();
  await page.locator("#fold").click();
  await expect(diameter(page)).toBeHidden();
  await expect.poll(height).toBeGreaterThan(before + 150);
  await page.locator("#fold").click();
  await expect(diameter(page)).toBeVisible();
});

test("a closed group says how much was changed", async ({ page }) => {
  await open(page);
  const size = page.locator("#settings details", { has: page.locator(".to-printer") });
  await expect(page.locator("#settings summary .count:not(:empty)")).toHaveCount(0);
  await diameter(page).fill("155");
  await diameter(page).press("Enter");
  await size.locator("summary").click();
  await expect(size.locator("summary .count")).toHaveText("1 changed");
  // A ready design is the standard for what comes after it.
  await page.locator('.card[data-name="Beehive"]').click();
  await expect(page.locator("#settings summary .count:not(:empty)")).toHaveCount(0);
});

test("the website opens from its copy, and a new version comes one visit later", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext();
  const before = (page: Page) => asUsual(page, "Potsblitz");
  expect(await copyFaults(context, { folder: "dist", before, ready })).toEqual([]);
  await context.close();
});

test("the page also starts as it is while somebody works on it", async ({ page }) => {
  test.setTimeout(60_000);
  const before = (page: Page) => asUsual(page, "Potsblitz");
  expect(await devFaults(page, { before, ready })).toEqual([]);
});
