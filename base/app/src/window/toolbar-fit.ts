/** One plugin piece in the toolbar: its full name, order, side and the width it takes when shown. */
export type ToolbarPieceRoom = {
  fullName: string;
  order: number;
  side: 'start' | 'end';
  width: number;
};

/** The toolbar's room and the widths of what never moves: the base's own items and the run controls (09 §3.2). */
export type ToolbarRoom = {
  // The width inside the toolbar's padding.
  room: number;
  baseStart: number[];
  baseEnd: number[];
  // 0 when the run controls have their own row, as on an upright phone (09 §4).
  run: number;
  // On a wide window the run controls sit in the middle, so both sides get the same room (toolbar.css).
  isRunCentered: boolean;
  // The gap between the sides and the run controls, and between items inside a side.
  sideGap: number;
  itemGap: number;
  moreWidth: number;
};

function sideWidth(widths: number[], itemGap: number): number {
  if (widths.length === 0) return 0;
  const total = widths.reduce((sum, width) => sum + width, 0);
  return total + itemGap * (widths.length - 1);
}

function fits(toolbar: ToolbarRoom, shown: ToolbarPieceRoom[], hasMore: boolean): boolean {
  const piecesOn = (side: 'start' | 'end') =>
    shown.filter((piece) => piece.side === side).map((piece) => piece.width);
  const more = hasMore ? [toolbar.moreWidth] : [];
  const start = sideWidth([...toolbar.baseStart, ...piecesOn('start')], toolbar.itemGap);
  const end = sideWidth([...toolbar.baseEnd, ...piecesOn('end'), ...more], toolbar.itemGap);
  const sides = toolbar.isRunCentered ? 2 * Math.max(start, end) : start + end;
  const run = toolbar.run === 0 ? toolbar.sideGap : toolbar.run + 2 * toolbar.sideGap;
  return sides + run <= toolbar.room;
}

/** The full names of the plugin pieces that move into More: the highest `order` first, until the rest fit (09 §3.2). */
export function choosePiecesToMove(toolbar: ToolbarRoom, pieces: ToolbarPieceRoom[]): string[] {
  // Sorting keeps the order of equal items, so pieces with one number keep their toolbar order.
  const shown = [...pieces].sort((first, second) => first.order - second.order);
  const moved: string[] = [];
  while (shown.length > 0 && !fits(toolbar, shown, moved.length > 0)) {
    const last = shown.pop();
    if (last !== undefined) moved.push(last.fullName);
  }
  return moved;
}
