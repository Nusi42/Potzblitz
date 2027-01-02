// What the page tests share: how the page is opened, and where things are on it.
import type { Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { asUsual, savedBy } from "../kit/testing/page.ts";

/** As somebody finds the page who was here before, with solids shown plainly and no light on. */
export async function open(page: Page): Promise<void> {
  await asUsual(page, "Potsblitz");
  // Without a graphics card a lit lamp takes seconds to draw.
  await page.addInitScript(() => {
    if (localStorage.getItem("Potsblitz.lit") === null)
      localStorage.setItem("Potsblitz.lit", "false");
  });
  await visit(page);
}
export async function visit(page: Page): Promise<void> {
  await page.goto(pathToFileURL("dist/index.html").href);
  await ready(page);
}
/** Many browsers that start at once make the first pot wait for some seconds. */
export const ready = (page: Page) =>
  page.locator('body[data-ready="true"]').waitFor({ timeout: 15_000 });
/** What the page begins with. */
export const FIRST = /^13\d(\.\d)? × 13\d(\.\d)? × 140\smm/;
export const facts = (page: Page) => page.locator("#facts");
/** The file with the solids. Fine ones take seconds, and more beside other browsers. */
export const exported = (page: Page) =>
  savedBy(page, () => page.getByRole("button", { name: "Export" }).click(), { timeout: 15_000 });
/** One of a few choices that are all shown. */
export const choice = (page: Page, row: string, name: string) =>
  page
    .getByRole("radiogroup", { name: row, exact: true })
    .getByRole("radio", { name, exact: true });
