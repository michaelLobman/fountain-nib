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
