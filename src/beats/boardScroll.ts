import {
  CARDS_TOP,
  HEADER_HEIGHT,
  MARGIN,
  ROOM_BELOW,
  cardBox,
  cardCenter,
  cardNearest,
  clamp,
} from "./columnLayout";
import type { BoardLayout, Place } from "./columnLayout";

export class BoardScroll {
  constructor(private readonly scroller: HTMLElement) {}

  revealPlace(layout: BoardLayout, place: Place): void {
    const { scroller } = this;
    const { x, y, height } = cardBox(layout, place);
    this.revealAcross(layout, x);
    scroller.scrollTop = scrolledTo(
      scroller.scrollTop,
      scroller.clientHeight,
      y - CARDS_TOP,
      y + height + ROOM_BELOW,
    );
  }

  revealHeader(layout: BoardLayout, index: number): void {
    const column = layout.columns[index];
    if (!column) return;
    const { x, y, height } = column;
    this.revealAcross(layout, x);
    const { scrollTop, clientHeight } = this.scroller;
    const inView =
      scrollTop <= y + height - HEADER_HEIGHT &&
      scrollTop + clientHeight >= y + HEADER_HEIGHT;
    if (!inView) this.scroller.scrollTop = y;
  }

  // What stays put when the cards change size: the selected card, or else the
  // one nearest the middle. A board still at its start just stays there.
  placeToHold(layout: BoardLayout, selected: Place | null): Place | null {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = this.scroller;
    if (selected) {
      const { x, y } = cardCenter(layout, selected);
      const inView =
        clamp(x, scrollLeft, scrollLeft + clientWidth) === x &&
        clamp(y, scrollTop, scrollTop + clientHeight) === y;
      if (inView) return selected;
    }
    if (scrollLeft === 0 && scrollTop === 0) return null;
    return cardNearest(layout, {
      x: scrollLeft + clientWidth / 2,
      y: scrollTop + clientHeight / 2,
    });
  }

  private revealAcross(layout: BoardLayout, x: number): void {
    const { scroller } = this;
    scroller.scrollLeft = scrolledTo(
      scroller.scrollLeft,
      scroller.clientWidth,
      x - MARGIN,
      x + layout.cardWidth + MARGIN,
    );
  }
}

function scrolledTo(
  current: number,
  size: number,
  start: number,
  end: number,
): number {
  return clamp(current, Math.min(start, end - size), start);
}
