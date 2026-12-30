const DEFAULT_LIMIT = 100;

export class UndoHistory<T> {
  private readonly past: T[] = [];
  private readonly undone: T[] = [];

  constructor(private readonly limit = DEFAULT_LIMIT) {}

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }

  record(state: T): void {
    this.undone.length = 0;
    this.remember(state);
  }

  get last(): T | undefined {
    return this.past.at(-1);
  }

  forgetLast(): void {
    this.past.pop();
  }

  undo(current: T): T | undefined {
    const previous = this.past.pop();
    if (previous !== undefined) this.undone.push(current);
    return previous;
  }

  redo(current: T): T | undefined {
    const next = this.undone.pop();
    if (next !== undefined) this.remember(current);
    return next;
  }

  update(change: (state: T) => T): void {
    for (const states of [this.past, this.undone]) {
      states.splice(0, states.length, ...states.map(change));
    }
  }

  clear(): void {
    this.past.length = 0;
    this.undone.length = 0;
  }

  private remember(state: T): void {
    this.past.push(state);
    if (this.past.length > this.limit) this.past.shift();
  }
}
