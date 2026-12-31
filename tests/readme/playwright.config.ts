import { defineConfig } from "@playwright/test";
import { GPU, recordings } from "../../kit/config/playwright.ts";

// The look of a print is slow without a graphics card.
export default defineConfig(recordings, { use: { launchOptions: GPU } });
