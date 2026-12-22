import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

// `vite build` maakt een gewone statische site. `--mode single` maakt één HTML-bestand voor demo's.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), ...(mode === "single" ? [viteSingleFile()] : [])],
  build: { outDir: mode === "single" ? "dist-single" : "dist", chunkSizeWarningLimit: 3000 },
  test: { environment: "jsdom", testTimeout: 20000 },
}));
