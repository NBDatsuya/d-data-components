import { fileURLToPath, URL } from "node:url";
import { resolve } from "node:path";

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import dts from "vite-plugin-dts";

/**
 * Library mode (single package for v1, see DECISION_LOG 2026-06-02).
 * - formats: ['es'] only — consumers tree-shake from preserved modules.
 * - All peers externalized; the engine bundles no UI library (AGENTS §2).
 * - Sub-entries mirror SPEC §16 package boundaries so a later monorepo
 *   split (pnpm-workspace) is mechanical.
 */
const PEER_EXTERNALS = [
  "vue",
  "primevue",
  "@primeuix/themes",
  "tailwindcss",
] as const;

export default defineConfig({
  plugins: [
    vue(),
    dts({
      tsconfigPath: "./tsconfig.json",
      // Types are the product (AGENTS §1) — emit per-module .d.ts.
      entryRoot: "src",
      include: ["src/**/*.ts", "src/**/*.vue"],
      // Rewrite `@/` alias imports back to relative paths in emitted .d.ts,
      // otherwise consumers can't resolve `@/...` from our published types.
      aliasesToRelative: true,
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    lib: {
      entry: {
        index: resolve(__dirname, "src/index.ts"),
        "components/data/index": resolve(__dirname, "src/components/data/index.ts"),
        "components/search-param/index": resolve(
          __dirname,
          "src/components/search-param/index.ts",
        ),
        "components/display/index": resolve(__dirname, "src/components/display/index.ts"),
        "components/dialog/index": resolve(__dirname, "src/components/dialog/index.ts"),
      },
      formats: ["es"],
    },
    rollupOptions: {
      // Externalize every peer + its deep imports (e.g. "primevue/inputtext").
      external: (id) =>
        PEER_EXTERNALS.some((peer) => id === peer || id.startsWith(`${peer}/`)),
      output: {
        // Preserve module structure so consumers tree-shake (WIP §3.2).
        preserveModules: true,
        preserveModulesRoot: "src",
        entryFileNames: "[name].js",
      },
    },
  },
});
