/** How far one arrow key press moves or resizes a card, a window or the palette bar's edge, in pixels. */
export const ARROW_STEP = 16;

/** Which way each arrow key goes, along and down. */
export const ARROW_MOVES: Readonly<Record<string, { x: number; y: number }>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
