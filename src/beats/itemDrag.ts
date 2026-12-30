import type { Point } from "./columnLayout";

export type ScrollAxis = "both" | "across" | "down";

export interface PressedItem {
  readonly id: string;
  readonly element: HTMLElement;
  readonly scrolls: ScrollAxis;
}

export interface ItemDragHost {
  readonly itemAt: (target: EventTarget | null) => PressedItem | null;
  readonly isControl: (target: EventTarget | null) => boolean;
  readonly canLift: (id: string) => boolean;
  readonly lift: (id: string) => void;
  readonly moveTo: (id: string, topLeft: Point) => void;
  readonly drop: (id: string, cancelled: boolean) => void;
}

interface Press {
  readonly item: PressedItem;
  readonly pointerId: number;
  readonly touch: boolean;
  readonly start: Point;
  current: Point;
  readonly holdTimer: number | null;
}

interface Drag {
  readonly id: string;
  readonly scrolls: ScrollAxis;
  readonly pointerId: number;
  readonly offset: Point;
  readonly start: Point;
  pointer: Point;
  canScroll: boolean;
}

type Listener = [EventTarget, string, EventListener, AddEventListenerOptions?];

const HOLD_MS = 220;
const MOVE_THRESHOLD = 6;
const EDGE = 50;
const SCROLL_STEP = 10;
const LIFT_BUZZ_MS = 10;

export class ItemDrag {
  private press: Press | null = null;
  private drag: Drag | null = null;
  private skipClick = false;
  private scrollFrame: number | null = null;
  private stopListening: (() => void) | null = null;

  constructor(
    private readonly scroller: HTMLElement,
    private readonly board: HTMLElement,
    private readonly host: ItemDragHost,
  ) {
    board.addEventListener("pointerdown", (event) => {
      this.onPointerDown(event);
    });
    board.addEventListener("contextmenu", (event) => {
      if (this.drag ?? this.press?.touch) event.preventDefault();
    });
  }

  private get view(): Window {
    return this.board.ownerDocument.defaultView ?? window;
  }

  get itemId(): string | null {
    return this.drag?.id ?? null;
  }

  consumeClick(): boolean {
    const skip = this.skipClick;
    this.skipClick = false;
    return skip;
  }

  cancel(): void {
    this.end(true);
  }

  abort(): void {
    this.drag = null;
    this.stopFollowing();
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.drag || this.press) return;
    this.skipClick = false;
    if (this.host.isControl(event.target)) return;
    const item = this.host.itemAt(event.target);
    if (!item || !this.host.canLift(item.id)) return;
    const start = { x: event.clientX, y: event.clientY };
    const touch = event.pointerType === "touch";
    this.press = {
      item,
      pointerId: event.pointerId,
      touch,
      start,
      current: start,
      holdTimer: touch
        ? this.view.setTimeout(() => {
            this.liftPressed();
          }, HOLD_MS)
        : null,
    };
    this.followPointer();
  }

  private followPointer(): void {
    const doc = this.board.ownerDocument;
    const listeners: Listener[] = [
      [
        doc,
        "pointermove",
        (event) => {
          this.onPointerMove(event as PointerEvent);
        },
      ],
      [
        doc,
        "pointerup",
        (event) => {
          if (this.isFollowed(event as PointerEvent)) this.end(false);
        },
      ],
      [
        doc,
        "pointercancel",
        (event) => {
          if (this.isFollowed(event as PointerEvent)) this.end(true);
        },
      ],
      [
        this.view,
        "blur",
        () => {
          this.end(true);
        },
      ],
      [
        doc,
        "touchmove",
        (event) => {
          if (this.drag) event.preventDefault();
        },
        { passive: false },
      ],
    ];
    for (const [target, type, listener, options] of listeners) {
      target.addEventListener(type, listener, options);
    }
    this.stopListening = () => {
      for (const [target, type, listener, options] of listeners) {
        target.removeEventListener(type, listener, options);
      }
    };
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.isFollowed(event)) return;
    if (!event.buttons) {
      this.end(false);
      return;
    }
    const pointer = { x: event.clientX, y: event.clientY };
    if (this.drag) {
      this.drag.pointer = pointer;
      this.drag.canScroll ||= hasMoved(this.drag.start, pointer);
      this.moveDragged();
      return;
    }
    const press = this.press;
    if (!press) return;
    press.current = pointer;
    if (!hasMoved(press.start, pointer)) return;
    if (press.touch) this.stopFollowing();
    else this.liftPressed();
  }

  private isFollowed(event: PointerEvent): boolean {
    const pointerId = this.drag?.pointerId ?? this.press?.pointerId;
    return pointerId === event.pointerId;
  }

  private liftPressed(): void {
    const press = this.press;
    if (!press) return;
    this.clearHold();
    this.press = null;
    const box = press.item.element.getBoundingClientRect();
    this.drag = {
      id: press.item.id,
      scrolls: press.item.scrolls,
      pointerId: press.pointerId,
      offset: { x: press.start.x - box.left, y: press.start.y - box.top },
      start: press.current,
      pointer: press.current,
      canScroll: !press.touch,
    };
    this.skipClick = true;
    if (press.touch && "vibrate" in this.view.navigator) {
      this.view.navigator.vibrate(LIFT_BUZZ_MS);
    }
    capturePointer(press.item.element, press.pointerId);
    this.host.lift(press.item.id);
    this.moveDragged();
    this.scrollNearEdges();
  }

  private moveDragged(): void {
    const drag = this.drag;
    if (!drag) return;
    const box = this.board.getBoundingClientRect();
    this.host.moveTo(drag.id, {
      x: drag.pointer.x - box.left - drag.offset.x,
      y: drag.pointer.y - box.top - drag.offset.y,
    });
  }

  private scrollNearEdges(): void {
    this.scrollFrame = null;
    const drag = this.drag;
    if (!drag) return;
    if (drag.canScroll) this.scrollTowards(drag);
    this.scrollFrame = this.view.requestAnimationFrame(() => {
      this.scrollNearEdges();
    });
  }

  private scrollTowards({ pointer, scrolls }: Drag): void {
    const box = this.scroller.getBoundingClientRect();
    const { scrollLeft, scrollTop } = this.scroller;
    const across =
      scrolls === "down" ? 0 : this.edgeStep(pointer.x, box.left, box.right);
    const down =
      scrolls === "across" ? 0 : this.edgeStep(pointer.y, box.top, box.bottom);
    if (across !== 0) this.scroller.scrollLeft += across;
    if (down !== 0) this.scroller.scrollTop += down;
    if (
      this.scroller.scrollLeft !== scrollLeft ||
      this.scroller.scrollTop !== scrollTop
    ) {
      this.moveDragged();
    }
  }

  private edgeStep(position: number, start: number, end: number): number {
    if (position < start + EDGE) return -SCROLL_STEP;
    return position > end - EDGE ? SCROLL_STEP : 0;
  }

  private end(cancelled: boolean): void {
    const drag = this.drag;
    this.drag = null;
    this.stopFollowing();
    if (drag) this.host.drop(drag.id, cancelled);
  }

  private stopFollowing(): void {
    this.clearHold();
    this.press = null;
    if (this.scrollFrame !== null) {
      this.view.cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = null;
    }
    this.stopListening?.();
    this.stopListening = null;
  }

  private clearHold(): void {
    const timer = this.press?.holdTimer;
    if (timer != null) this.view.clearTimeout(timer);
  }
}

function hasMoved(from: Point, to: Point): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= MOVE_THRESHOLD;
}

function capturePointer(element: HTMLElement, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    return;
  }
}
