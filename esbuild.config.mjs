import { builtinModules } from "node:module";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import esbuild from "esbuild";

const OUT_DIR = path.join("dist", "fountain-nib");
const STATIC_FILES = ["manifest.json", "styles.css"];
const watch = process.argv.includes("--watch");

const external = [
  "obsidian",
  "electron",
  "@codemirror/*",
  "@lezer/*",
  ...builtinModules,
];

async function copyStaticFiles() {
  await mkdir(OUT_DIR, { recursive: true });
  await Promise.all(
    STATIC_FILES.map((file) => copyFile(file, path.join(OUT_DIR, file))),
  );
}

const copyStaticFilesPlugin = {
  name: "copy-static-files",
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length === 0) await copyStaticFiles();
    });
  },
};

const context = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2022",
  external,
  loader: { ".ttf": "binary" },
  outfile: path.join(OUT_DIR, "main.js"),
  sourcemap: watch ? "inline" : false,
  minify: !watch,
  logLevel: "info",
  plugins: [copyStaticFilesPlugin],
});

if (watch) {
  await context.watch();
} else {
  await context.rebuild();
  await context.dispose();
}
