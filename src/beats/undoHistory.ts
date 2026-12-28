const DEFAULT_LIMIT = 100;

export class UndoHistory<T> {
  private readonly past: T[] = [];

  constructor(private readonly limit = DEFAULT_LIMIT) {}

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  record(state: T): void {
    this.past.push(state);
    if (this.past.length > this.limit) this.past.shift();
  }

  takeLast(): T | undefined {
    return this.past.pop();
  }

  update(change: (state: T) => T): void {
    this.past.splice(0, this.past.length, ...this.past.map(change));
  }

  clear(): void {
    this.past.length = 0;
  }
}
