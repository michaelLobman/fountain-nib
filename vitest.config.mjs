import { readFile } from "node:fs/promises";
import { defineConfig } from "vitest/config";

const binaryFontLoader = {
  name: "binary-font-loader",
  enforce: "pre",
  async load(id) {
    if (!id.endsWith(".ttf")) return null;
    const base64 = (await readFile(id)).toString("base64");
    return `export default Uint8Array.from(atob("${base64}"), (c) => c.charCodeAt(0));`;
  },
};

export default defineConfig({
  plugins: [binaryFontLoader],
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
