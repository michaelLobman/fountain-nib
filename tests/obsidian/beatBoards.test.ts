import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Plugin } from "obsidian";
import { registerBeatBoards } from "../../src/obsidian/beatBoards";
import { BEAT_BOARD_VIEW } from "../../src/obsidian/beatBoardView";
import { Events, MarkdownView } from "../support/fakeObsidian";
import type { FileView } from "../support/fakeObsidian";

vi.mock("obsidian", () => import("../support/fakeObsidian"));

vi.mock("../../src/obsidian/beatBoardView", async () => {
  const obsidian = await import("../support/fakeObsidian");
  return {
    BEAT_BOARD_ICON: "layout-grid",
    BEAT_BOARD_VIEW: "fountain-nib-beat-board",
    BeatBoardView: class extends obsidian.FileView {
      constructor(
        leaf: unknown,
        readonly showAsText: (view: unknown) => void,
      ) {
        super(leaf);
      }

      focusBoard(): void {
        return;
      }
    },
  };
});

interface BoardView extends FileView {
  readonly showAsText: (view: unknown) => void;
}

interface ViewState {
  readonly type: string;
  readonly pinned?: boolean;
}

const file = { path: "Beats.md", basename: "Beats" };

class FakeLeaf {
  view: FileView = this.textView();
  pinned = false;
  readonly switches: string[] = [];
  private readonly held: (() => void)[] = [];
  holdsSwitches = false;

  constructor(
    private readonly createBoard: (leaf: FakeLeaf) => FileView,
    private readonly onLayoutChange: () => void,
  ) {}

  getViewState(): ViewState {
    return { type: this.type, pinned: this.pinned };
  }

  async setViewState({ type, pinned }: ViewState): Promise<void> {
    this.switches.push(type);
    if (this.holdsSwitches) {
      await new Promise<void>((resolve) => this.held.push(resolve));
    }
    this.view =
      type === BEAT_BOARD_VIEW ? this.createBoard(this) : this.textView();
    this.view.file = file;
    this.pinned = pinned ?? false;
    this.onLayoutChange();
  }

  finishSwitch(): void {
    this.holdsSwitches = false;
    this.held.shift()?.();
  }

  get type(): string {
    return this.view instanceof MarkdownView ? "markdown" : BEAT_BOARD_VIEW;
  }

  private textView(): FileView {
    const view = new MarkdownView(this);
    view.file = file;
    return view;
  }
}

let frontmatter: Record<string, unknown> | null;
let metadataCache: Events & { getFileCache: () => unknown };
let leaf: FakeLeaf;
let turnPluginOff: () => void;

beforeEach(() => {
  frontmatter = { beats: true };
  metadataCache = Object.assign(new Events(), {
    getFileCache: () => frontmatter && { frontmatter },
  });
  let createBoard: (leaf: FakeLeaf) => FileView = () => {
    throw new Error("No board view registered");
  };
  const workspaceEvents = new Events();
  leaf = new FakeLeaf(
    (own) => createBoard(own),
    () => {
      workspaceEvents.trigger("layout-change");
    },
  );
  const workspace = Object.assign(workspaceEvents, {
    onLayoutReady: (ready: () => void) => {
      ready();
    },
    iterateAllLeaves: (visit: (leaf: FakeLeaf) => void) => {
      visit(leaf);
    },
    getLeavesOfType: (type: string) => (leaf.type === type ? [leaf] : []),
    getActiveViewOfType: () => null,
  });
  const plugin = {
    app: { workspace, metadataCache },
    registerView: (_type: string, create: typeof createBoard) => {
      createBoard = create;
    },
    registerEvent: () => undefined,
    addCommand: () => undefined,
  };
  const closeBoards = registerBeatBoards(plugin as unknown as Plugin);
  turnPluginOff = () => {
    workspaceEvents.detachAll();
    metadataCache.detachAll();
    closeBoards();
  };
});

async function propertiesChange(
  properties: Record<string, unknown> | null,
): Promise<void> {
  frontmatter = properties;
  metadataCache.trigger("changed");
  await settle();
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function textViewOf({ view }: FakeLeaf): MarkdownView {
  if (!(view instanceof MarkdownView)) throw new Error("Not showing text");
  return view;
}

async function showAsText(): Promise<void> {
  const board = leaf.view as BoardView;
  board.showAsText(board);
  await settle();
}

describe("registerBeatBoards", () => {
  it("shows an open board note as a board, keeping the pane pinned", async () => {
    await settle();
    await propertiesChange({});
    expect(leaf.type).toBe("markdown");
    leaf.pinned = true;
    await propertiesChange({ beats: true });
    expect(leaf.type).toBe(BEAT_BOARD_VIEW);
    expect(leaf.pinned).toBe(true);
  });

  it("keeps Show as text until Show as beat board is pressed", async () => {
    await settle();
    await showAsText();
    await propertiesChange({ beats: true, tags: "story" });
    expect(leaf.type).toBe("markdown");
    const [action] = textViewOf(leaf).actions;
    expect(action?.title).toBe("Show as beat board");
    action?.press();
    await settle();
    expect(leaf.type).toBe(BEAT_BOARD_VIEW);
  });

  it("applies a change made while the pane is switching once that ends", async () => {
    await settle();
    await propertiesChange({});
    leaf.switches.length = 0;
    leaf.holdsSwitches = true;
    await propertiesChange({ beats: true });
    await propertiesChange({ beats: true });
    expect(leaf.switches).toEqual([BEAT_BOARD_VIEW]);
    await propertiesChange({});
    leaf.finishSwitch();
    await settle();
    expect(leaf.switches).toEqual([BEAT_BOARD_VIEW, "markdown"]);
    expect(leaf.type).toBe("markdown");
  });

  it("removes Show as beat board once the note stops being a board", async () => {
    await settle();
    await showAsText();
    const view = textViewOf(leaf);
    expect(view.actions).toHaveLength(1);
    await propertiesChange({});
    expect(view.actions).toEqual([]);
  });

  it("goes back to text when the plugin is turned off", async () => {
    await settle();
    expect(leaf.type).toBe(BEAT_BOARD_VIEW);
    turnPluginOff();
    await settle();
    expect(leaf.type).toBe("markdown");
  });
});
