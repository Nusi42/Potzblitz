import { defineConfig } from "@playwright/test";
import { pageTests } from "./kit/config/playwright.ts";

export default defineConfig(pageTests);
