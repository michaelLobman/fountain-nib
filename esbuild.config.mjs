import { builtinModules } from "node:module";
import { copyFile, lstat, mkdir } from "node:fs/promises";
import path from "node:path";
import esbuild from "esbuild";

const OUT_DIR = path.join("dist", "fountain-nib");
const STATIC_FILES = ["manifest.json", "styles.css"];
const PLUGIN_FILES = ["main.js", ...STATIC_FILES];
const watch = process.argv.includes("--watch");
const skipVaults = process.argv.includes("--skip-vaults");
const VAULT_PLUGIN_DIRS = skipVaults
  ? []
  : (process.env.OBSIDIAN_PLUGIN_DIRS ?? "")
      .split("\n")
      .map((dir) => dir.trim())
      .filter((dir) => dir !== "");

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

async function checkVaultPluginDir(dir) {
  if (!path.isAbsolute(dir)) {
    throw new Error(`OBSIDIAN_PLUGIN_DIRS needs absolute paths: ${dir}`);
  }
  const stats = await lstat(dir).catch(() => null);
  if (stats?.isSymbolicLink()) {
    throw new Error(
      `This plugin folder is a symbolic link, which iCloud does not sync. ` +
        `Replace it with a real folder: ${dir}`,
    );
  }
}

async function copyToVault(dir) {
  await mkdir(dir, { recursive: true });
  await Promise.all(
    PLUGIN_FILES.map((file) =>
      copyFile(path.join(OUT_DIR, file), path.join(dir, file)),
    ),
  );
  console.log(`Copied plugin to ${dir}`);
}

const copyFilesPlugin = {
  name: "copy-files",
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length > 0) return;
      await copyStaticFiles();
      await Promise.all(VAULT_PLUGIN_DIRS.map(copyToVault));
    });
  },
};

await Promise.all(VAULT_PLUGIN_DIRS.map(checkVaultPluginDir));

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
  plugins: [copyFilesPlugin],
});

if (watch) {
  await context.watch();
} else {
  await context.rebuild();
  await context.dispose();
}
