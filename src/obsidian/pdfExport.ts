import { Notice, TFile, getFrontMatterInfo, parseYaml } from "obsidian";
import type { App, Plugin } from "obsidian";
import { exportName, exportPath } from "../export/exportFileName";
import { missingCharactersWarning } from "../export/missingCharacters";
import { renderPdf } from "../export/pdf";
import type { RenderedPdf } from "../export/pdf";
import { layoutScriptDocument } from "../export/scriptDocument";
import { COURIER_PRIME } from "../fonts/courierPrime";
import { openMarkdownViews } from "./markdownViews";
import type { Frontmatter } from "../fountain/scriptNote";
import { isScriptFile } from "./scriptFiles";

const COMMAND_NAME = "Export to PDF";
const MENU_ICON = "file-down";
const WARNING_DURATION_MS = 15_000;
const ERROR_DURATION_MS = 15_000;

export function registerPdfExport(plugin: Plugin): void {
  const { app } = plugin;
  const exporting = new Set<TFile>();

  const startExport = (file: TFile): void => {
    if (exporting.has(file)) return;
    exporting.add(file);
    const progress = new Notice(`Exporting “${file.basename}” to PDF…`, 0);
    void exportScript(app, file).finally(() => {
      progress.hide();
      exporting.delete(file);
    });
  };

  plugin.addCommand({
    id: "export-pdf",
    name: COMMAND_NAME,
    checkCallback: (checking) => {
      const file = app.workspace.getActiveFile();
      if (!file || !isScriptFile(app, file)) return false;
      if (!checking) startExport(file);
      return true;
    },
  });

  plugin.registerEvent(
    app.workspace.on("file-menu", (menu, file) => {
      if (!(file instanceof TFile) || !isScriptFile(app, file)) return;
      menu.addItem((item) =>
        item
          .setTitle(COMMAND_NAME)
          .setIcon(MENU_ICON)
          .onClick(() => {
            startExport(file);
          }),
      );
    }),
  );
}

async function exportScript(app: App, file: TFile): Promise<void> {
  let saved: SavedPdf;
  try {
    saved = await savePdf(app, file);
  } catch (error) {
    reportError(`Couldn't export “${file.basename}” to PDF`, error);
    return;
  }
  try {
    await app.workspace.getLeaf("tab").openFile(saved.pdf);
  } catch (error) {
    reportError(`Saved “${saved.pdf.path}”, but couldn't open it`, error);
  }
  if (saved.missingCharacters.length > 0) {
    new Notice(
      missingCharactersWarning(file.basename, saved.missingCharacters),
      WARNING_DURATION_MS,
    );
  }
}

interface SavedPdf {
  readonly pdf: TFile;
  readonly missingCharacters: readonly string[];
}

async function savePdf(app: App, file: TFile): Promise<SavedPdf> {
  const { bytes, missingCharacters, title } = await buildPdf(app, file);
  const pdf = await app.vault.createBinary(
    exportPath(
      file.parent?.path ?? "",
      exportName(title, file.basename),
      new Date(),
      (path) => app.vault.getAbstractFileByPath(path) !== null,
    ),
    toArrayBuffer(bytes),
  );
  return { pdf, missingCharacters };
}

function reportError(message: string, error: unknown): void {
  console.error(`Fountain Nib: ${message}`, error);
  new Notice(`${message}: ${errorMessage(error)}`, ERROR_DURATION_MS);
}

interface BuiltPdf extends RenderedPdf {
  readonly title: string;
}

async function buildPdf(app: App, file: TFile): Promise<BuiltPdf> {
  const text = await currentText(app, file);
  const { pages, info } = layoutScriptDocument(
    text,
    frontmatterOf(text) ?? app.metadataCache.getFileCache(file)?.frontmatter,
    file.basename,
  );
  return {
    ...(await renderPdf(pages, COURIER_PRIME, info)),
    title: info.title,
  };
}

async function currentText(app: App, file: TFile): Promise<string> {
  const openEditor = openMarkdownViews(app).find((view) => view.file === file);
  return openEditor ? openEditor.editor.getValue() : app.vault.read(file);
}

function frontmatterOf(text: string): Frontmatter | undefined {
  const { exists, frontmatter } = getFrontMatterInfo(text);
  if (!exists) return undefined;
  try {
    const parsed: unknown = parseYaml(frontmatter);
    return isFrontmatter(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function isFrontmatter(value: unknown): value is Frontmatter {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
