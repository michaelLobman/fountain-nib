import { FileView, MarkdownView } from "obsidian";
import type {
  App,
  Plugin,
  TAbstractFile,
  TFile,
  WorkspaceLeaf,
} from "obsidian";
import { beatsPropertyKey, canBecomeBeatsNote } from "../beats/beatsNote";
import {
  BEAT_BOARD_ICON,
  BEAT_BOARD_VIEW,
  BeatBoardView,
} from "./beatBoardView";
import { openMarkdownViews } from "./markdownViews";
import { isBeatsFile, noteOf, checkNoteProperty } from "./scriptFiles";

export function registerBeatBoards(plugin: Plugin): () => void {
  const { app } = plugin;
  const decidedFor = new WeakMap<WorkspaceLeaf, TFile>();
  const switching = new WeakSet<WorkspaceLeaf>();
  const boardActions = new Map<MarkdownView, HTMLElement>();

  const switchView = async (
    leaf: WorkspaceLeaf,
    file: TFile,
    type: string,
  ): Promise<void> => {
    if (switching.has(leaf)) return;
    switching.add(leaf);
    try {
      const { pinned } = leaf.getViewState();
      await leaf.setViewState({
        type,
        state: { file: file.path },
        ...(pinned === undefined ? {} : { pinned }),
      });
    } finally {
      switching.delete(leaf);
    }
  };

  const showAsBoard = async (
    leaf: WorkspaceLeaf,
    file: TFile,
  ): Promise<void> => {
    decidedFor.set(leaf, file);
    await switchView(leaf, file, BEAT_BOARD_VIEW);
    const active = app.workspace.getActiveViewOfType(BeatBoardView);
    if (active?.leaf === leaf) active.focusBoard();
  };

  const showAsText = async (
    leaf: WorkspaceLeaf,
    file: TFile,
  ): Promise<void> => {
    decidedFor.set(leaf, file);
    await switchView(leaf, file, "markdown");
  };

  const syncBoardAction = (view: MarkdownView): void => {
    const wanted = isBeatsFile(app, view.file);
    const action = boardActions.get(view);
    if (wanted && !action) {
      boardActions.set(
        view,
        view.addAction(BEAT_BOARD_ICON, "Show as beat board", () => {
          if (view.file) void showAsBoard(view.leaf, view.file);
        }),
      );
    } else if (!wanted && action) {
      action.remove();
      boardActions.delete(view);
    }
  };

  const decide = (leaf: WorkspaceLeaf, file: TFile): void => {
    if (decidedFor.get(leaf) === file || !isIndexed(app, file)) return;
    decidedFor.set(leaf, file);
    if (isBeatsFile(app, file)) void showAsBoard(leaf, file);
  };

  const returnBoardsToText = (changed: TAbstractFile | null): void => {
    for (const { file, leaf } of openBoardViews(app)) {
      if (!file || !isIndexed(app, file) || isBeatsFile(app, file)) continue;
      if (changed ? file !== changed : decidedFor.get(leaf) === file) continue;
      void showAsText(leaf, file);
    }
  };

  const syncOpenViews = (): void => {
    for (const [view, action] of boardActions) {
      if (view.leaf.view === view && view.containerEl.isConnected) continue;
      action.remove();
      boardActions.delete(view);
    }
    app.workspace.iterateAllLeaves((leaf) => {
      const shown = leaf.view instanceof FileView ? leaf.view.file : null;
      if (decidedFor.get(leaf) !== shown) decidedFor.delete(leaf);
    });
    for (const view of openMarkdownViews(app)) {
      syncBoardAction(view);
      if (view.file) decide(view.leaf, view.file);
    }
    returnBoardsToText(null);
  };

  const recheck = (changed: TAbstractFile): void => {
    for (const view of openMarkdownViews(app)) {
      if (view.file !== changed) continue;
      syncBoardAction(view);
      decide(view.leaf, view.file);
    }
    returnBoardsToText(changed);
  };

  plugin.registerView(
    BEAT_BOARD_VIEW,
    (leaf) =>
      new BeatBoardView(leaf, (view) => {
        if (view.file) void showAsText(view.leaf, view.file);
      }),
  );
  app.workspace.onLayoutReady(syncOpenViews);
  plugin.registerEvent(app.workspace.on("file-open", syncOpenViews));
  plugin.registerEvent(app.workspace.on("layout-change", syncOpenViews));
  plugin.registerEvent(app.metadataCache.on("changed", recheck));

  plugin.addCommand({
    id: "make-beat-board",
    name: "Make this note a beat board",
    checkCallback: (checking) => {
      const view = app.workspace.getActiveViewOfType(MarkdownView);
      const file = view?.file;
      if (!view || !file || !canBecomeBeatsNote(noteOf(app, file))) {
        return false;
      }
      if (!checking) {
        void checkNoteProperty(
          app,
          file,
          beatsPropertyKey,
          "a beat board",
        ).then((made) => {
          if (made) void showAsBoard(view.leaf, file);
        });
      }
      return true;
    },
  });

  return () => {
    for (const action of boardActions.values()) action.remove();
    for (const leaf of app.workspace.getLeavesOfType(BEAT_BOARD_VIEW)) {
      void leaf.setViewState({ ...leaf.getViewState(), type: "markdown" });
    }
  };
}

function isIndexed(app: App, file: TFile): boolean {
  return app.metadataCache.getFileCache(file) !== null;
}

function openBoardViews(app: App): BeatBoardView[] {
  return app.workspace
    .getLeavesOfType(BEAT_BOARD_VIEW)
    .map((leaf) => leaf.view)
    .filter((view): view is BeatBoardView => view instanceof BeatBoardView);
}
