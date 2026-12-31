import { Notice, Platform, Scope, TextFileView } from "obsidian";
import type { IconName, TFile, WorkspaceLeaf } from "obsidian";
import { BeatBoard } from "../beats/beatBoard";
import { parseBoard, writeBoard } from "../beats/boardText";
import type { CardSize } from "../beats/columnLayout";
import { confirmDelete } from "./confirmDeleteModal";
import { NOTICE_DURATION_MS } from "./notices";

export const BEAT_BOARD_VIEW = "fountain-nib-beat-board";
export const BEAT_BOARD_ICON = "layout-grid";

interface SizeAction {
  readonly size: CardSize;
  readonly icon: IconName;
  readonly label: string;
}

const SIZE_ACTIONS: readonly SizeAction[] = [
  { size: "small", icon: "grid-3x-3", label: "Small cards" },
  { size: "normal", icon: "grid-2x-2", label: "Normal cards" },
  { size: "large", icon: "square", label: "Large cards" },
];

export class BeatBoardView extends TextFileView {
  private readonly board: BeatBoard;
  private readonly sizeActions = new Map<CardSize, HTMLElement>();
  private loadedFile: TFile | null = null;
  private focusOnceLoaded = false;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly showAsText: (view: BeatBoardView) => void,
  ) {
    super(leaf);
    this.contentEl.addClass("fn-beat-board");
    this.contentEl.inert = true;
    this.board = new BeatBoard(this.contentEl, {
      mobile: Platform.isMobile,
      onChange: () => {
        this.requestSave();
      },
      confirmDelete: (what, onAnswer) => {
        void confirmDelete(this.app, what).then(onAnswer);
      },
      onDelete: showDeletedNotice,
      onCardSize: (size) => {
        this.showCardSize(size);
      },
    });
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "z", () => {
      return !(this.hasFocus() && this.board.undo());
    });
    const redo = () => !(this.hasFocus() && this.board.redo());
    this.scope.register(["Mod", "Shift"], "z", redo);
    this.scope.register(["Mod"], "y", redo);
    this.addAction("file-text", "Show as text", () => {
      this.showAsText(this);
    });
    if (Platform.isPhone) {
      this.addAction("columns-3", "List or columns", () => {
        this.board.toggleSmallCards();
      });
    } else {
      this.addSizeActions();
    }
    if (Platform.isMobile) {
      this.addAction("repeat", "Flip all cards", () => {
        this.board.flipAllCards();
      });
      this.addAction("plus", "New card", () => {
        if (this.loadedFile) this.board.addCard();
      });
    }
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (active) => {
        if (active === this.leaf) this.focusBoard();
      }),
    );
  }

  focusBoard(): void {
    if (this.loadedFile) this.board.focus();
    else this.focusOnceLoaded = true;
  }

  override getViewType(): string {
    return BEAT_BOARD_VIEW;
  }

  override getIcon(): IconName {
    return BEAT_BOARD_ICON;
  }

  override getDisplayText(): string {
    return this.file?.basename ?? "Beat board";
  }

  override getViewData(): string {
    this.board.markSaved();
    return writeBoard(this.board.contents());
  }

  // Obsidian can move this view to another note, and names that note in `file`
  // before reading it. Until then the board still belongs to the last note, so
  // saving would replace the new note's text with it.
  override async save(clear?: boolean): Promise<void> {
    if (!this.loadedFile || this.loadedFile !== this.file) return;
    await super.save(clear);
  }

  override async onUnloadFile(file: TFile): Promise<void> {
    this.contentEl.inert = true;
    try {
      await super.onUnloadFile(file);
    } catch (error) {
      this.contentEl.inert = false;
      throw error;
    }
    this.loadedFile = null;
    this.focusOnceLoaded = false;
    this.clear();
  }

  override setViewData(data: string, clear: boolean): void {
    if (clear) {
      this.board.load(parseBoard(data));
    } else if (data !== writeBoard(this.board.contents())) {
      this.board.show(parseBoard(data));
    }
    this.unlock();
  }

  override clear(): void {
    this.board.load(parseBoard(""));
  }

  protected override async onClose(): Promise<void> {
    this.board.destroy();
    await super.onClose();
  }

  private unlock(): void {
    this.loadedFile = this.file;
    this.contentEl.inert = false;
    if (!this.focusOnceLoaded) return;
    this.focusOnceLoaded = false;
    if (this.app.workspace.getActiveViewOfType(BeatBoardView) === this) {
      this.board.focus();
    }
  }

  private addSizeActions(): void {
    for (const { size, icon, label } of [...SIZE_ACTIONS].reverse()) {
      const action = this.addAction(icon, label, () => {
        this.board.setCardSize(size);
      });
      this.sizeActions.set(size, action);
    }
    this.showCardSize("normal");
  }

  private showCardSize(shown: CardSize): void {
    for (const [size, action] of this.sizeActions) {
      action.toggleClass("is-active", size === shown);
      action.setAttribute("aria-pressed", String(size === shown));
    }
  }

  private hasFocus(): boolean {
    return this.contentEl.contains(this.contentEl.ownerDocument.activeElement);
  }
}

function showDeletedNotice(what: string, undo: () => void): () => void {
  const message = createFragment((fragment) => {
    fragment.appendText(`Deleted ${what}.`);
    fragment
      .createEl("button", { text: "Undo", cls: "fn-notice-undo" })
      .addEventListener("click", undo);
  });
  const notice = new Notice(message, NOTICE_DURATION_MS.result);
  return () => {
    notice.hide();
  };
}
