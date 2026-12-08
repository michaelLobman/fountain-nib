import { defineConfig } from "vitest/config";
import baseConfig from "./vitest.config.mjs";

// Timing suite for long scripts, kept out of `npm test`: run `npm run bench`.
export default defineConfig({
  ...baseConfig,
  test: {
    ...baseConfig.test,
    include: ["tests/performance/**/*.perf.ts"],
    testTimeout: 120_000,
    silent: false,
  },
});
