// The built page, opened from disk as a user does.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { alike } from "../kit/testing/pictures.ts";

async function open(page: Page): Promise<void> {
  await page.goto(pathToFileURL("dist/index.html").href);
  await ready(page);
}
const ready = (page: Page) => page.locator('body[data-ready="true"]').waitFor();
const facts = (page: Page) => page.locator("#facts");
const width = (page: Page) => page.getByRole("textbox", { name: "Width" });

test("a size changes the solid, undo takes it back, and it is kept", async ({ page }) => {
  await open(page);
  await expect(facts(page)).toHaveText("40 × 30 × 20 mm");
  await width(page).fill("55,5");
  await width(page).press("Enter");
  await expect(facts(page)).toHaveText("55.5 × 30 × 20 mm");
  await page.keyboard.press("Control+z");
  await expect(facts(page)).toHaveText("40 × 30 × 20 mm");
  await page.keyboard.press("Control+Shift+z");
  await expect(facts(page)).toHaveText("55.5 × 30 × 20 mm");
  await page.reload();
  await expect(facts(page)).toHaveText("55.5 × 30 × 20 mm");
});

test("under a dialog no key and no file changes anything", async ({ page }) => {
  await open(page);
  await width(page).fill("50");
  await width(page).press("Enter");
  await page.getByRole("button", { name: "About" }).click();
  await page.keyboard.press("Control+z");
  await drop(page, '{ "width": 99 }');
  await page.getByRole("button", { name: "Close" }).click();
  await expect(facts(page)).toHaveText("50 × 30 × 20 mm");
});

/** Drops a file, or a text when it is undefined. */
const drop = (page: Page, text: string | undefined) =>
  page.evaluate((text) => {
    const data = new DataTransfer();
    if (text === undefined) data.setData("text/plain", "words");
    else data.items.add(new File([text], "a.json"));
    const event = (name: string) =>
      new DragEvent(name, { dataTransfer: data, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event("dragover"));
    const marked = document.body.classList.contains("over");
    document.body.dispatchEvent(event("drop"));
    return marked;
  }, text);

test("a design is dropped, saved and exported", async ({ page }) => {
  await open(page);
  expect(await drop(page, undefined)).toBe(false);
  expect(await drop(page, '{ "width": 12 }')).toBe(true);
  await expect(facts(page)).toHaveText("12 × 30 × 20 mm");
  await drop(page, "no design");
  await expect(page.locator("#toast")).toHaveText("This file holds no design of this program.");
  // In a field, too, and never the browser's own dialog.
  await width(page).fill("13");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("Control+s"),
  ]);
  expect(file.suggestedFilename()).toBe("Potzblitz.json");
  expect(JSON.parse(readFileSync(await file.path(), "utf8"))).toMatchObject({ width: 13 });
  await ready(page);
  const [solid] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(readFileSync(await solid.path()).length).toBe(84 + 12 * 50);
});

test("a file is pasted, but text for a field stays text", async ({ page }) => {
  await open(page);
  const paste = (into: string, text: string) =>
    page.evaluate(
      ([into = "", text = ""]) => {
        const clipboardData = new DataTransfer();
        clipboardData.items.add(new File(['{ "width": 12 }'], "a.json"));
        if (text) clipboardData.setData("text/plain", text);
        const event = new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        });
        document.querySelector(into)?.dispatchEvent(event);
        return event.defaultPrevented;
      },
      [into, text],
    );
  expect(await paste("#settings input:not([type=range])", "words")).toBe(false);
  await expect(facts(page)).toHaveText("40 × 30 × 20 mm");
  expect(await paste("body", "words")).toBe(true);
  await expect(facts(page)).toHaveText("12 × 30 × 20 mm");
});

test("the view follows the pointer, the wheel and the keys, and comes back", async ({ page }) => {
  await open(page);
  const view = page.locator("#view");
  const seen = () => view.screenshot();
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
  expect(alike(await seen(), first)).toBe(true);
  // The graphics card is taken away and given back.
  await page.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    const lose = canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    const back = new Promise((done) => {
      canvas?.addEventListener("webglcontextrestored", done);
    });
    lose?.loseContext();
    await new Promise((done) => {
      setTimeout(done, 50);
    });
    lose?.restoreContext();
    await back;
  });
  expect(alike(await seen(), first)).toBe(true);
});

test("colours and language are chosen and kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  expect(await theme()).toBe("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(theme).toBe("dark");
  await page.getByRole("button", { name: "Colours: like the system" }).click();
  expect(await theme()).toBe("light");
  await page.getByRole("combobox", { name: "Language" }).selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await theme()).toBe("light");
});

test("a group stays folded in another language", async ({ page }) => {
  await open(page);
  await page.locator("summary").click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("de");
  await expect(page.locator("details.group")).not.toHaveAttribute("open");
});

test("every text of the page goes through the translation", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("Potzblitz.language", "test");
  });
  await open(page);
  const plain = await page.evaluate(() =>
    [...document.querySelectorAll("button, summary, label, .name span, [aria-label]")]
      .map((e) => e.getAttribute("aria-label") ?? e.textContent)
      .filter((s) => s !== "" && !s.startsWith("⟦")),
  );
  expect(plain).toEqual([]);
});
