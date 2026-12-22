import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { dragRuler } from '../drag-edits';
import type { DragKind, PieceDrag } from '../drag-edits';
import { rulerLength } from '../rulers';
import type { Ruler } from '../rulers';

// A press that moves less than this is a click.
const DRAG_STARTS_AFTER_PIXELS = 6;

type DragSetup = {
  ruler: Ruler;
  // What a drag does in the mode now, or nothing.
  kind: DragKind | undefined;
  smallestLength: number;
  onDone: (ruler: Ruler) => void;
};

/** Where a drag began, and where each piece was then. The pieces move while it goes on. */
type DragStart = { x: number; piece: number; pieces: DOMRect[]; isRightToLeft: boolean };

function readStart(event: PointerEvent<HTMLElement>): DragStart | undefined {
  const buttons = [...event.currentTarget.children];
  const piece = buttons.findIndex(
    (button) => event.target instanceof Node && button.contains(event.target),
  );
  if (piece === -1 || event.button !== 0) return undefined;
  const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
  const pieces = buttons.map((button) => button.getBoundingClientRect());
  return { x: event.clientX, piece, pieces, isRightToLeft };
}

// Past either end of the ruler, the drag is over the piece at that end.
function pieceUnder(start: DragStart, x: number): number {
  const isPast = (box: DOMRect) => (start.isRightToLeft ? x < box.left : x > box.right);
  return Math.min(start.pieces.length - 1, start.pieces.filter(isPast).length);
}

function readDrag(start: DragStart, x: number, ruler: Ruler): PieceDrag {
  const pixels = start.isRightToLeft ? start.x - x : x - start.x;
  const width = start.pieces.reduce((total, box) => total + box.width, 0);
  const wholeNotes = width === 0 ? 0 : (pixels / width) * rulerLength(ruler);
  return { piece: start.piece, overPiece: pieceUnder(start, x), pixels, wholeNotes };
}

/** Dragging along a ruler's pieces, by mouse, pen or finger. Gives the ruler as the drag has it now, and the handlers for the pieces' box. */
export function usePieceDrag({ ruler, kind, smallestLength, onDone }: DragSetup) {
  const [dragged, setDragged] = useState<Ruler | undefined>(undefined);
  const start = useRef<DragStart | undefined>(undefined);
  // The browser sends a click after a drag; that one must not also press a piece.
  const isClickOfDrag = useRef(false);

  const end = () => {
    start.current = undefined;
    setDragged(undefined);
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      isClickOfDrag.current = false;
      start.current = kind === undefined ? undefined : readStart(event);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (start.current === undefined || kind === undefined) return;
      const drag = readDrag(start.current, event.clientX, ruler);
      if (dragged === undefined && Math.abs(drag.pixels) < DRAG_STARTS_AFTER_PIXELS) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragged(dragRuler(ruler, kind, drag, smallestLength));
    },
    onPointerUp: () => {
      isClickOfDrag.current = dragged !== undefined;
      if (dragged !== undefined) onDone(dragged);
      end();
    },
    onPointerCancel: end,
    onClickCapture: (event: MouseEvent) => {
      if (isClickOfDrag.current) event.stopPropagation();
      isClickOfDrag.current = false;
    },
  };
  return { shown: dragged ?? ruler, handlers };
}
