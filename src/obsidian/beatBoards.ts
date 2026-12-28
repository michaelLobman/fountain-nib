import { FileView, MarkdownView } from "obsidian";
import type { App, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { beatsPropertyKey, canBecomeBeatsNote } from "../beats/beatsNote";
import {
  BEAT_BOARD_ICON,
  BEAT_BOARD_VIEW,
  BeatBoardView,
} from "./beatBoardView";
import { isBeatsFile, noteOf, checkNoteProperty } from "./scriptFiles";

export function registerBeatBoards(plugin: Plugin): () => void {
  const { app } = plugin;
  const textChosenFor = new WeakMap<WorkspaceLeaf, TFile>();
  const switching = new WeakSet<WorkspaceLeaf>();
  const resyncAfterSwitch = new WeakSet<WorkspaceLeaf>();
  const boardActions = new Map<MarkdownView, HTMLElement>();

  const switchView = async (
    leaf: WorkspaceLeaf,
    file: TFile,
    type: string,
  ): Promise<void> => {
    if (switching.has(leaf)) {
      resyncAfterSwitch.add(leaf);
      return;
    }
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
      if (resyncAfterSwitch.delete(leaf)) syncLeaf(leaf);
    }
  };

  const showAsBoard = async (
    leaf: WorkspaceLeaf,
    file: TFile,
  ): Promise<void> => {
    textChosenFor.delete(leaf);
    await switchView(leaf, file, BEAT_BOARD_VIEW);
    const active = app.workspace.getActiveViewOfType(BeatBoardView);
    if (active?.leaf === leaf) active.focusBoard();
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

  const syncLeaf = (leaf: WorkspaceLeaf): void => {
    const { view } = leaf;
    const file = view instanceof FileView ? view.file : null;
    if (!file) return;
    if (textChosenFor.get(leaf) !== file) textChosenFor.delete(leaf);
    if (view instanceof MarkdownView) {
      syncBoardAction(view);
      if (!isBeatsFile(app, file)) {
        if (isIndexed(app, file)) textChosenFor.delete(leaf);
      } else if (!textChosenFor.has(leaf)) {
        void showAsBoard(leaf, file);
      }
    } else if (
      view instanceof BeatBoardView &&
      isIndexed(app, file) &&
      !isBeatsFile(app, file)
    ) {
      void switchView(leaf, file, "markdown");
    }
  };

  const syncOpenViews = (): void => {
    for (const [view, action] of boardActions) {
      if (view.leaf.view === view && view.containerEl.isConnected) continue;
      action.remove();
      boardActions.delete(view);
    }
    app.workspace.iterateAllLeaves(syncLeaf);
  };

  plugin.registerView(
    BEAT_BOARD_VIEW,
    (leaf) =>
      new BeatBoardView(leaf, (view) => {
        if (!view.file) return;
        textChosenFor.set(view.leaf, view.file);
        void switchView(view.leaf, view.file, "markdown");
      }),
  );
  app.workspace.onLayoutReady(syncOpenViews);
  plugin.registerEvent(app.workspace.on("file-open", syncOpenViews));
  plugin.registerEvent(app.workspace.on("layout-change", syncOpenViews));
  plugin.registerEvent(app.metadataCache.on("changed", syncOpenViews));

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
        void checkNoteProperty(app, file, beatsPropertyKey, "a beat board");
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
