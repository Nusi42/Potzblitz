import { defineConfig } from "@playwright/test";
import { recordings } from "../../kit/config/playwright.ts";

export default defineConfig(recordings);
