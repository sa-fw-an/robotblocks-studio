import type { CSSProperties } from 'react';

/** The edges of the dropdown's button on the screen, from `getBoundingClientRect`. */
export type ButtonBox = { top: number; bottom: number; left: number; right: number; width: number };

type Size = { width: number; height: number };

// The list sits this far from its button, and keeps this far from the screen's edges.
const GAP_PX = 4;
const EDGE_PX = 8;

/** Where an open dropdown list goes: below its button, or above it when there is more room there. */
export function placeList(
  button: ButtonBox,
  list: Size,
  screen: Size,
  isRightToLeft: boolean,
): CSSProperties {
  const roomBelow = screen.height - button.bottom - GAP_PX - EDGE_PX;
  const roomAbove = button.top - GAP_PX - EDGE_PX;
  const isAbove = list.height > roomBelow && roomAbove > roomBelow;
  const width = Math.max(list.width, button.width);
  const vertical = isAbove
    ? { bottom: screen.height - button.top + GAP_PX }
    : { top: button.bottom + GAP_PX };
  const startEdge = isRightToLeft ? screen.width - button.right : button.left;
  // The list lines up with the button's start edge, but never runs off the far side of the screen.
  const start = Math.max(EDGE_PX, Math.min(startEdge, screen.width - EDGE_PX - width));
  const horizontal = isRightToLeft ? { right: start } : { left: start };
  return {
    ...vertical,
    ...horizontal,
    minWidth: button.width,
    maxWidth: screen.width - 2 * EDGE_PX,
    maxHeight: isAbove ? roomAbove : roomBelow,
    transformOrigin: isAbove ? 'bottom' : 'top',
  };
}
