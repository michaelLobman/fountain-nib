import { Modal } from "obsidian";
import type { App } from "obsidian";

class ConfirmDeleteModal extends Modal {
  private confirmed = false;
  private readonly deleteButton: HTMLButtonElement;

  constructor(
    app: App,
    what: string,
    private readonly onAnswer: (confirmed: boolean) => void,
  ) {
    super(app);
    this.setTitle(`Delete ${what}?`);
    const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
    buttons
      .createEl("button", { text: "Cancel" })
      .addEventListener("click", () => {
        this.close();
      });
    this.deleteButton = buttons.createEl("button", {
      text: "Delete",
      cls: "mod-warning",
    });
    this.deleteButton.addEventListener("click", () => {
      this.confirmed = true;
      this.close();
    });
  }

  override onOpen(): void {
    this.deleteButton.focus();
  }

  // Answers once the modal is gone, so it can't take focus back from the board.
  override onClose(): void {
    window.setTimeout(() => {
      this.onAnswer(this.confirmed);
    });
  }
}

export function confirmDelete(app: App, what: string): Promise<boolean> {
  return new Promise((resolve) => {
    new ConfirmDeleteModal(app, what, resolve).open();
  });
}
