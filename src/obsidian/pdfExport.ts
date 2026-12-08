import { MarkdownView, Notice, TFile } from "obsidian";
import type { App, Plugin } from "obsidian";
import { exportPath } from "../export/exportFileName";
import { renderPdf } from "../export/pdf";
import { layoutScriptDocument } from "../export/scriptDocument";
import { COURIER_PRIME } from "../fonts/courierPrime";
import { isScriptFile } from "./scriptFiles";

const COMMAND_NAME = "Export to PDF";
const MENU_ICON = "file-down";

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
  try {
    const pdf = await app.vault.createBinary(
      exportPath(
        file.parent?.path ?? "",
        file.basename,
        new Date(),
        (path) => app.vault.getAbstractFileByPath(path) !== null,
      ),
      toArrayBuffer(await buildPdf(app, file)),
    );
    await app.workspace.getLeaf("tab").openFile(pdf);
  } catch (error) {
    console.error("Fountain Nib: PDF export failed", error);
    new Notice(
      `Couldn't export “${file.basename}” to PDF: ${errorMessage(error)}`,
    );
  }
}

async function buildPdf(app: App, file: TFile): Promise<Uint8Array> {
  const { pages, info } = layoutScriptDocument(
    await currentText(app, file),
    app.metadataCache.getFileCache(file)?.frontmatter,
    file.basename,
  );
  return renderPdf(pages, COURIER_PRIME, info);
}

async function currentText(app: App, file: TFile): Promise<string> {
  const openEditor = app.workspace
    .getLeavesOfType("markdown")
    .map((leaf) => leaf.view)
    .find((view) => view instanceof MarkdownView && view.file === file);
  return openEditor instanceof MarkdownView
    ? openEditor.editor.getValue()
    : app.vault.read(file);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
