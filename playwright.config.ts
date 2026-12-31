import { defineConfig } from "@playwright/test";
import { pageTests } from "./kit/config/playwright.ts";

// They check what comes, not how fast: a busy computer may take its time.
export default defineConfig(pageTests, { expect: { timeout: 15_000 } });
