import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlacedPiece } from './piece-order';
import { choosePiecesToMove } from './toolbar-fit';
import type { ToolbarPieceRoom, ToolbarRoom } from './toolbar-fit';

/** The plugin pieces on each side of the toolbar, in order. */
type ToolbarPieces = { start: PlacedPiece[]; end: PlacedPiece[] };

/** The `data-rbs-target` of the More button, which the measuring leaves out: the fitting adds it. */
const MORE_TARGET = 'base.more';

// More is an icon button, and every icon button is the touch size (--rbs-touch in window.css).
const MORE_BUTTON_WIDTH = 44;
// The toolbar CSS's own sizes: the run controls sit in the middle on a wide window and get their own row on an upright phone.
const CENTERED_RUN_QUERY = '(min-width: 1024px)';
const OWN_ROW_RUN_QUERY = '(max-width: 599px)';

// A gap the browser gives as a word, like `normal`, is no room.
function readPixels(value: string): number {
  const pixels = Number.parseFloat(value);
  return Number.isNaN(pixels) ? 0 : pixels;
}

// Everything that stays put: the base's items and the pieces with no `act`, which can't move (09 §3.2).
function measureFixedItems(side: Element | null, movable: readonly string[]): number[] {
  if (side === null) return [];
  const items = [...side.querySelectorAll<HTMLElement>(':scope > [data-rbs-target]')];
  return items
    .filter((item) => {
      const target = item.dataset.rbsTarget ?? '';
      return target !== MORE_TARGET && !movable.includes(target);
    })
    .map((item) => item.offsetWidth);
}

function measureToolbar(header: HTMLElement, movable: readonly string[]): ToolbarRoom {
  const style = getComputedStyle(header);
  const start = header.querySelector('.rbs-toolbar-start');
  const run = header.querySelector<HTMLElement>('.rbs-run');
  const isRunOnOwnRow = window.matchMedia(OWN_ROW_RUN_QUERY).matches;
  return {
    room: header.clientWidth - readPixels(style.paddingLeft) - readPixels(style.paddingRight),
    baseStart: measureFixedItems(start, movable),
    baseEnd: measureFixedItems(header.querySelector('.rbs-toolbar-end'), movable),
    run: run === null || isRunOnOwnRow ? 0 : run.offsetWidth,
    isRunCentered: window.matchMedia(CENTERED_RUN_QUERY).matches,
    sideGap: readPixels(style.columnGap),
    itemGap: start === null ? 0 : readPixels(getComputedStyle(start).columnGap),
    moreWidth: MORE_BUTTON_WIDTH,
  };
}

// Only a piece with an `act` can move: More presses it by that act (09 §3.2).
function movableOf(pieces: PlacedPiece[]): PlacedPiece[] {
  return pieces.filter((placed) => placed.piece.act !== undefined);
}

type SidePiece = { placed: PlacedPiece; side: ToolbarPieceRoom['side'] };

// A moved piece's button is hidden, so it keeps the width it had when it was last shown.
function measurePieces(
  header: HTMLElement,
  pieces: ToolbarPieces,
  widths: Map<string, number>,
): ToolbarPieceRoom[] {
  const sides = [
    ...movableOf(pieces.start).map((placed): SidePiece => ({ placed, side: 'start' })),
    ...movableOf(pieces.end).map((placed): SidePiece => ({ placed, side: 'end' })),
  ];
  return sides.map(({ placed, side }) => {
    const { fullName } = placed;
    const item = header.querySelector<HTMLElement>(`[data-rbs-target="${fullName}"]`);
    if (item !== null && !item.hasAttribute('data-moved')) widths.set(fullName, item.offsetWidth);
    return { fullName, order: placed.piece.order, side, width: widths.get(fullName) ?? 0 };
  });
}

function isSameList(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((name, index) => name === second[index]);
}

/** Which plugin pieces don't fit in the toolbar and move into More. It decides again when the toolbar changes size (09 §3.2). */
export function usePiecesToMove(header: HTMLElement | null, pieces: ToolbarPieces): string[] {
  const [moved, setMoved] = useState<string[]>([]);
  const [, setToolbarWidth] = useState(0);
  const widths = useRef(new Map<string, number>());
  // A new width draws the toolbar again, and the layout effect below decides again.
  useEffect(() => {
    if (header === null) return;
    const observer = new ResizeObserver(() => {
      setToolbarWidth(header.clientWidth);
    });
    observer.observe(header);
    return () => {
      observer.disconnect();
    };
  }, [header]);
  // After every drawing, before the paint: new pieces, words or a title change the widths too.
  useLayoutEffect(() => {
    if (header === null) return;
    const shown = measurePieces(header, pieces, widths.current);
    const movable = shown.map((piece) => piece.fullName);
    const next = choosePiecesToMove(measureToolbar(header, movable), shown);
    setMoved((before) => (isSameList(before, next) ? before : next));
  });
  return moved;
}
