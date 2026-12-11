import {
  FileView,
  Notice,
  TFile,
  getFrontMatterInfo,
  parseYaml,
} from "obsidian";
import type { App, Plugin, WorkspaceLeaf } from "obsidian";
import { exportName, exportPath } from "../export/exportFileName";
import { missingCharactersWarning } from "../export/missingCharacters";
import type { RenderedPdf } from "../export/pdf";
import { PAPERS } from "../export/paper";
import type { Paper, PaperSize } from "../export/paper";
import { saveWithFreeName } from "../export/saveWithFreeName";
import { layoutScriptDocument } from "../export/scriptDocument";
import { parseFrontmatter } from "../fountain/frontmatter";
import type { Frontmatter } from "../fountain/scriptNote";
import { openMarkdownViews } from "./markdownViews";
import { isScriptFile } from "./scriptFiles";

const COMMAND_NAME = "Export to PDF";
const MENU_ICON = "file-down";
const WARNING_DURATION_MS = 15_000;
const ERROR_DURATION_MS = 15_000;
const PDF_VIEW_TYPE = "pdf";

export function registerPdfExport(
  plugin: Plugin,
  paperSize: () => PaperSize,
): void {
  const { app } = plugin;
  const exporting = new Set<TFile>();
  const openPdf = pdfOpener(app);

  const startExport = (file: TFile): void => {
    if (exporting.has(file)) return;
    exporting.add(file);
    const progress = new Notice(`Exporting “${file.basename}” to PDF…`, 0);
    const paper = PAPERS[paperSize()];
    void exportScript(app, file, paper, openPdf).finally(() => {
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

type PdfOpener = (script: TFile, pdf: TFile) => Promise<void>;

interface OpenedPdf {
  readonly leaf: WorkspaceLeaf;
  readonly path: string;
}

function pdfOpener(app: App): PdfOpener {
  const lastOpened = new Map<string, OpenedPdf>();
  const isStillShowing = ({ leaf, path }: OpenedPdf): boolean =>
    app.workspace.getLeavesOfType(PDF_VIEW_TYPE).includes(leaf) &&
    leaf.view instanceof FileView &&
    leaf.view.file?.path === path;
  return async (script, pdf) => {
    const previous = lastOpened.get(script.path);
    const leaf =
      previous && isStillShowing(previous)
        ? previous.leaf
        : app.workspace.getLeaf("tab");
    lastOpened.set(script.path, { leaf, path: pdf.path });
    await leaf.openFile(pdf, { active: true });
  };
}

async function exportScript(
  app: App,
  file: TFile,
  paper: Paper,
  openPdf: PdfOpener,
): Promise<void> {
  let saved: SavedPdf;
  try {
    saved = await savePdf(app, file, paper);
  } catch (error) {
    reportError(`Couldn't export “${file.basename}” to PDF`, error);
    return;
  }
  try {
    await openPdf(file, saved.pdf);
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

async function savePdf(app: App, file: TFile, paper: Paper): Promise<SavedPdf> {
  const { bytes, missingCharacters, title } = await buildPdf(app, file, paper);
  const name = exportName(title, file.basename);
  const data = bytes.slice().buffer;
  const exists = (path: string): boolean => fileExists(app, path);
  const pdf = await saveWithFreeName({
    choosePath: () =>
      exportPath(file.parent?.path ?? "", name, new Date(), exists),
    exists,
    create: (path) => app.vault.createBinary(path, data),
  });
  return { pdf, missingCharacters };
}

function fileExists(app: App, path: string): boolean {
  return app.vault.getAbstractFileByPath(path) !== null;
}

function reportError(message: string, error: unknown): void {
  console.error(`Fountain Nib: ${message}`, error);
  new Notice(`${message}: ${errorMessage(error)}`, ERROR_DURATION_MS);
}

interface BuiltPdf extends RenderedPdf {
  readonly title: string;
}

async function buildPdf(
  app: App,
  file: TFile,
  paper: Paper,
): Promise<BuiltPdf> {
  const text = await currentText(app, file);
  const [{ renderPdf }, { COURIER_PRIME }] = await Promise.all([
    import("../export/pdf"),
    import("../fonts/courierPrime"),
  ]);
  const { pages, info } = layoutScriptDocument(
    text,
    frontmatterOf(text) ?? app.metadataCache.getFileCache(file)?.frontmatter,
    file.basename,
    paper,
  );
  return {
    ...(await renderPdf(pages, COURIER_PRIME, info, paper)),
    title: info.title,
  };
}

async function currentText(app: App, file: TFile): Promise<string> {
  const openEditor = openMarkdownViews(app).find((view) => view.file === file);
  return openEditor ? openEditor.editor.getValue() : app.vault.read(file);
}

function frontmatterOf(text: string): Frontmatter | undefined {
  const { exists, frontmatter } = getFrontMatterInfo(text);
  return exists ? parseFrontmatter(frontmatter, parseYaml) : undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
