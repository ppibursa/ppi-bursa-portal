import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" lets the static build run from any GitHub Pages sub-path; routing uses the URL hash.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist", sourcemap: false },
});
