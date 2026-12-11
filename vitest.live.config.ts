/**
 * vitest.live.config.ts — Tests contra fuentes externas REALES (internet).
 * Solo `tests/live/**`. Uso: npm run test:live (ver tests/live/fuentes.live.test.ts).
 * La config normal (vitest.config.ts) los excluye.
 */
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/live/**/*.live.test.ts"],
    testTimeout: 30_000,
    retry: 1,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
