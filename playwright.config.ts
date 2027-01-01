import { defineConfig } from "@playwright/test";
import { pageTests } from "./kit/config/playwright.ts";

// Each page has three workers that compute, besides the drawing: as many browsers as Playwright
// starts by itself keep each other waiting until tests run out of time.
export default defineConfig({ ...pageTests, workers: "20%" });
