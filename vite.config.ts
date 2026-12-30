import { defineConfig } from "vite";
import { oneFile, pageBuild } from "./kit/build/one-file.ts";

export default defineConfig({ ...pageBuild(), plugins: [oneFile({ lasting: "" })] });
