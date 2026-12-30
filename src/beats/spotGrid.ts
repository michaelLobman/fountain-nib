import { canClose, isTaken } from "./boardEntries";
import type { BoardColumn } from "./boardEntries";
import { placesIn } from "./columnLayout";
import type { BoardLayout, Box, Place } from "./columnLayout";
import {
  createElement,
  createMoveLeftButton,
  createMoveUpButton,
  createPlusButton,
  onPress,
  placeBox,
} from "./domElements";

export interface SpotHost {
  readonly fill: (place: Place) => void;
  readonly close: (id: string) => void;
  readonly closeColumn: (column: number) => void;
}

interface SpotElement {
  readonly root: HTMLElement;
  readonly fill: HTMLButtonElement;
}

const SPOT_CLASS = "fn-spot";
const SELECTED_CLASS = "fn-spot-selected";
const CLOSE_COLUMN_CLASS = "fn-spot-close-column";
// Spots with a card below them are in the note, so they have an id.
export const SAVED_SPOT_SELECTOR = `.${SPOT_CLASS}[data-id]`;

export class SpotGrid {
  // By column, then row, so the spot under the pointer stays the same element
  // when another is filled or emptied between pressing and letting go.
  private readonly columns: Map<number, SpotElement>[] = [];

  constructor(
    private readonly board: HTMLElement,
    private readonly host: SpotHost,
  ) {}

  show(columns: readonly BoardColumn[], layout: BoardLayout): void {
    const count = Math.max(this.columns.length, layout.columns.length);
    for (let column = 0; column < count; column++) {
      const box = layout.columns[column];
      const cards = columns[column]?.cards ?? [];
      const places = box ? [...placesIn(box).entries()] : [];
      const empty = places.filter(([row]) => !isTaken(cards[row]));
      const label =
        column < columns.length ? "Add card" : "Add card in a new column";
      this.showColumn(column, new Map(empty), cards, label);
      const closable = !layout.stacked && canClose(columns, column);
      this.showColumnClosers(column, closable);
    }
  }

  mark(selectedId: string | null): void {
    for (const { root } of this.all()) {
      const selected = selectedId !== null && root.dataset.id === selectedId;
      root.classList.toggle(SELECTED_CLASS, selected);
    }
  }

  rootsIn(column: number): ReadonlyMap<number, HTMLElement> {
    const spots = this.columns[column] ?? new Map<number, SpotElement>();
    const inOrder = [...spots].sort(([a], [b]) => a - b);
    return new Map(inOrder.map(([row, { root }]) => [row, root]));
  }

  spotOf(id: string): HTMLElement | undefined {
    return this.all().find(({ root }) => root.dataset.id === id)?.fill;
  }

  private all(): SpotElement[] {
    return this.columns.flatMap((spots) => [...spots.values()]);
  }

  private showColumn(
    column: number,
    empty: ReadonlyMap<number, Box>,
    cards: BoardColumn["cards"],
    label: string,
  ): void {
    const spots = (this.columns[column] ??= new Map<number, SpotElement>());
    for (const [row, { root }] of spots) {
      if (empty.has(row)) continue;
      root.remove();
      spots.delete(row);
    }
    for (const [row, box] of empty) {
      const spot = spots.get(row) ?? this.create({ column, index: row });
      spots.set(row, spot);
      placeBox(spot.root, box);
      const saved = cards[row];
      if (saved) spot.root.dataset.id = saved.id;
      else delete spot.root.dataset.id;
      spot.fill.tabIndex = row <= cards.length ? 0 : -1;
      spot.fill.setAttribute("aria-label", label);
    }
  }

  // On every spot, but Tab stops only at the top one.
  private showColumnClosers(column: number, closable: boolean): void {
    for (const [row, { root }] of this.columns[column] ?? []) {
      const shown = root.querySelector(`.${CLOSE_COLUMN_CLASS}`);
      if (!closable) shown?.remove();
      else if (!shown) root.append(this.createColumnCloser(column, row));
    }
  }

  private createColumnCloser(column: number, row: number): HTMLElement {
    const close = createMoveLeftButton(
      this.board.ownerDocument,
      CLOSE_COLUMN_CLASS,
      "Close this empty column",
    );
    close.tabIndex = row === 0 ? 0 : -1;
    onPress(close, () => {
      this.host.closeColumn(column);
    });
    return close;
  }

  private create(place: Place): SpotElement {
    const doc = this.board.ownerDocument;
    const root = createElement(doc, "div", SPOT_CLASS);
    const fill = createPlusButton(doc, "fn-spot-fill", "Add card");
    onPress(fill, () => {
      this.host.fill(place);
    });
    const close = createMoveUpButton(
      doc,
      "fn-spot-close",
      "Move cards up (Delete)",
    );
    onPress(close, () => {
      const { id } = root.dataset;
      if (id !== undefined) this.host.close(id);
    });
    root.append(fill, close);
    this.board.append(root);
    return { root, fill };
  }
}
