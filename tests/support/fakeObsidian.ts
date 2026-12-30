type Listener = () => void;

export class Events {
  private readonly listeners = new Map<string, Listener[]>();

  on(name: string, listener: Listener): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
  }

  detachAll(): void {
    this.listeners.clear();
  }

  trigger(name: string): void {
    for (const listener of this.listeners.get(name) ?? []) listener();
  }
}

export class FileView {
  file: unknown = null;
  readonly containerEl = { isConnected: true };

  constructor(readonly leaf: unknown) {}
}

export class MarkdownView extends FileView {
  readonly actions: { title: string; press: () => void }[] = [];

  addAction(_icon: string, title: string, press: () => void): object {
    const action = { title, press };
    this.actions.push(action);
    return {
      remove: () => {
        this.actions.splice(this.actions.indexOf(action), 1);
      },
    };
  }
}

export class Notice {
  constructor(readonly message: string) {}
}

export class TFile {
  readonly path: string = "";
}

const SAVE_DELAY_MS = 2000;

/** Loads, saves and unloads in the same order as Obsidian's TextFileView. */
export abstract class TextFileView extends FileView {
  override file: TFile | null = null;
  readonly contentEl = document.createElement("div");
  readonly app: FakeViewApp;
  private savedText: string | null = null;
  private pendingSave: ReturnType<typeof setTimeout> | undefined;

  constructor(leaf: { readonly app: FakeViewApp }) {
    super(leaf);
    this.app = leaf.app;
    document.body.append(this.contentEl);
  }

  abstract getViewData(): string;
  abstract setViewData(data: string, clear: boolean): void;
  abstract clear(): void;

  registerEvent(): void {
    return;
  }

  addAction(): HTMLElement {
    return document.createElement("button");
  }

  readonly requestSave = (): void => {
    this.pendingSave ??= setTimeout(() => {
      this.pendingSave = undefined;
      void this.save();
    }, SAVE_DELAY_MS);
  };

  async loadFile(file: TFile | null): Promise<void> {
    if (this.file) await this.onUnloadFile(this.file);
    this.file = file;
    if (file) await this.onLoadFile(file);
  }

  async onLoadFile(file: TFile): Promise<void> {
    const text = await this.app.vault.read(file);
    if (file !== this.file) return;
    this.savedText = text;
    this.setViewData(text, true);
  }

  async onUnloadFile(file: TFile): Promise<void> {
    if (file === this.file) await this.save(true);
    clearTimeout(this.pendingSave);
    this.pendingSave = undefined;
  }

  // A view whose text didn't change keeps its text and isn't cleared.
  async save(clear = false): Promise<void> {
    if (!this.file) return;
    const text = this.getViewData();
    const before = this.savedText;
    if (before === null || before === text) return;
    this.savedText = text;
    try {
      await this.app.vault.modify(this.file, text);
    } catch (error) {
      this.savedText = before;
      throw error;
    }
    if (!clear) return;
    this.savedText = null;
    this.clear();
  }

  async onClose(): Promise<void> {
    await this.loadFile(null);
  }
}

export interface FakeViewApp {
  readonly vault: {
    read(file: TFile): Promise<string>;
    modify(file: TFile, text: string): Promise<void>;
  };
  readonly workspace: Events & {
    getActiveViewOfType(type: unknown): unknown;
  };
  readonly scope: object;
}

export const Platform = { isMobile: false, isPhone: false };

export class Scope {
  register(): void {
    return;
  }
}

export class Modal {
  constructor(readonly app: unknown) {}
}
