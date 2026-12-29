import { Notice, Platform, Scope, TextFileView } from "obsidian";
import type { IconName, WorkspaceLeaf } from "obsidian";
import { BeatBoard } from "../beats/beatBoard";
import { parseBoard, writeBoard } from "../beats/boardText";
import { NOTICE_DURATION_MS } from "./notices";

export const BEAT_BOARD_VIEW = "fountain-nib-beat-board";
export const BEAT_BOARD_ICON = "layout-grid";

export class BeatBoardView extends TextFileView {
  private readonly board: BeatBoard;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly showAsText: (view: BeatBoardView) => void,
  ) {
    super(leaf);
    this.contentEl.addClass("fn-beat-board");
    this.board = new BeatBoard(this.contentEl, {
      mobile: Platform.isMobile,
      onChange: () => {
        this.requestSave();
      },
      onDelete: showDeletedNotice,
    });
    this.scope = new Scope(this.app.scope);
    this.scope.register(["Mod"], "z", () => {
      return !(this.hasFocus() && this.board.undo());
    });
    this.scope.register(["Mod", "Shift"], "z", () => {
      return !(this.hasFocus() && this.board.redo());
    });
    this.addAction("file-text", "Show as text", () => {
      this.showAsText(this);
    });
    if (Platform.isPhone) {
      this.addAction("columns-3", "Overview", () => {
        this.board.toggleOverview();
      });
    }
    if (Platform.isMobile) {
      this.addAction("repeat", "Flip all cards", () => {
        this.board.flipAllCards();
      });
      this.addAction("plus", "New card", () => {
        this.board.addCard();
      });
    }
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (active) => {
        if (active === this.leaf) this.focusBoard();
      }),
    );
  }

  focusBoard(): void {
    this.board.focus();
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

  override setViewData(data: string, clear: boolean): void {
    if (clear) {
      this.board.load(parseBoard(data));
    } else if (data !== writeBoard(this.board.contents())) {
      this.board.show(parseBoard(data));
    }
  }

  override clear(): void {
    this.board.load(parseBoard(""));
  }

  protected override async onClose(): Promise<void> {
    this.board.destroy();
    await super.onClose();
  }

  private hasFocus(): boolean {
    return this.contentEl.contains(this.contentEl.ownerDocument.activeElement);
  }
}

function showDeletedNotice(title: string, undo: () => void): void {
  const message = createFragment((fragment) => {
    fragment.appendText(
      title === "" ? "Deleted a card." : `Deleted “${title}”.`,
    );
    fragment
      .createEl("button", { text: "Undo", cls: "fn-notice-undo" })
      .addEventListener("click", undo);
  });
  new Notice(message, NOTICE_DURATION_MS.result);
}
