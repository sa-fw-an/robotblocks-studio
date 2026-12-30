import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlacedPiece } from './piece-order';
import { choosePiecesToMove, fits } from './toolbar-fit';
import type { ToolbarPieceRoom, ToolbarRoom } from './toolbar-fit';

/** The `data-rbs-target` of the More button, which the measuring leaves out: the fitting adds it. */
const MORE_TARGET = 'base.more';

// The toolbar CSS's own sizes: the run controls sit in the middle on a wide window and get their own row on an upright phone.
const CENTERED_RUN_QUERY = '(min-width: 1024px)';
const OWN_ROW_RUN_QUERY = '(max-width: 599px)';

// A gap the browser gives as a word, like `normal`, is no room.
function readPixels(value: string): number {
  const pixels = Number.parseFloat(value);
  return Number.isNaN(pixels) ? 0 : pixels;
}

// Everything that stays put: the base's items and the pieces with no `act`, which can't move.
// A piece that draws nothing now takes no room, not even a gap.
function measureFixedItems(side: Element | null, movable: readonly string[]): number[] {
  if (side === null) return [];
  const items = [...side.querySelectorAll<HTMLElement>(':scope > [data-rbs-target]')];
  return items
    .filter((item) => {
      const target = item.dataset.rbsTarget ?? '';
      return target !== MORE_TARGET && !movable.includes(target);
    })
    .map((item) => item.offsetWidth)
    .filter((width) => width > 0);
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
    // More is as wide as every icon button with no words, like Undo.
    moreWidth: header.querySelector<HTMLElement>('.rbs-undo-redo button')?.offsetWidth ?? 0,
  };
}

// Only a piece with an `act` can move: More presses it by that act.
function movableOf(pieces: PlacedPiece[]): PlacedPiece[] {
  return pieces.filter((placed) => placed.piece.act !== undefined);
}

// A moved piece's button is hidden, so it keeps the width it had when it was last shown.
function measurePieces(
  header: HTMLElement,
  pieces: PlacedPiece[],
  widths: Map<string, number>,
): ToolbarPieceRoom[] {
  return movableOf(pieces).map((placed) => {
    const { fullName } = placed;
    const item = header.querySelector<HTMLElement>(`[data-rbs-target="${fullName}"]`);
    if (item !== null && !item.hasAttribute('data-moved')) widths.set(fullName, item.offsetWidth);
    return { fullName, order: placed.piece.order, width: widths.get(fullName) ?? 0 };
  });
}

// Which buttons show their words beside their icons: all of them, or Play alone.
type WordsShown = 'all' | 'play';

// Whether the toolbar still fits with these words. They change widths, so they are tried on the page itself,
// all before the paint, so nothing flickers.
function doWordsFit(
  header: HTMLElement,
  words: WordsShown,
  bare: ToolbarRoom,
  pieces: PlacedPiece[],
): boolean {
  header.dataset.words = words;
  const movable = movableOf(pieces).map((placed) => placed.fullName);
  const worded = measureToolbar(header, movable);
  const shown = measurePieces(header, pieces, new Map());
  // The start keeps the width it has without words, so words never squeeze the title.
  return fits({ ...worded, baseStart: bare.baseStart }, shown, false);
}

// On its own row, as on a phone, the run buttons wrap when big words take too much room.
function isRunWrapped(header: HTMLElement): boolean {
  const play = header.querySelector<HTMLElement>('.rbs-play');
  const step = header.querySelector<HTMLElement>('.rbs-run-quiet');
  return play?.offsetTop !== step?.offsetTop;
}

// Play keeps its word the longest. With pieces in More, there is no room for words beside the end's icons.
function showWordsThatFit(
  header: HTMLElement,
  bare: ToolbarRoom,
  pieces: PlacedPiece[],
  hasMore: boolean,
): void {
  if (!hasMore && doWordsFit(header, 'all', bare, pieces)) return;
  if (bare.run === 0) {
    header.dataset.words = 'play';
    if (!isRunWrapped(header)) return;
  } else if (!hasMore && doWordsFit(header, 'play', bare, pieces)) return;
  delete header.dataset.words;
}

function isSameList(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((name, index) => name === second[index]);
}

/** Which plugin pieces don't fit in the toolbar and move into More. When all fit, it also shows the buttons' words
 * if there is room. It decides again when the toolbar, the title or the run controls change size. */
export function usePiecesToMove(header: HTMLElement | null, pieces: PlacedPiece[]): string[] {
  const [moved, setMoved] = useState<string[]>([]);
  const [, setResizeCount] = useState(0);
  const widths = useRef(new Map<string, number>());
  // A new size draws the toolbar again, and the layout effect below decides again. The title and the run controls
  // redraw without the toolbar, so they are watched too.
  useEffect(() => {
    if (header === null) return;
    const observer = new ResizeObserver(() => {
      setResizeCount((count) => count + 1);
    });
    observer.observe(header);
    for (const part of header.querySelectorAll('.rbs-toolbar-start > *, .rbs-run')) {
      observer.observe(part);
    }
    return () => {
      observer.disconnect();
    };
  }, [header]);
  // After every drawing, before the paint: new pieces, words or a title change the widths too.
  useLayoutEffect(() => {
    if (header === null) return;
    delete header.dataset.words;
    const shown = measurePieces(header, pieces, widths.current);
    const movable = shown.map((piece) => piece.fullName);
    const bare = measureToolbar(header, movable);
    const next = choosePiecesToMove(bare, shown);
    showWordsThatFit(header, bare, pieces, next.length > 0);
    setMoved((before) => (isSameList(before, next) ? before : next));
  });
  return moved;
}
