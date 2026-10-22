import type { Box, Viewport } from './tour-steps';

// The card keeps this far from the target, and from the page's edges, in CSS pixels.
const GAP_TO_TARGET = 12;
const PAGE_GUTTER = 16;

/** The size of the tour card in CSS pixels. */
export type CardSize = { width: number; height: number };

function clamp(value: number, smallest: number, largest: number): number {
  return Math.min(Math.max(value, smallest), Math.max(smallest, largest));
}

// Below the target if it fits, else above it, else inside a big target like the workspace, near its top.
function chooseTop(target: Box, card: CardSize, viewport: Viewport): number {
  const lowest = viewport.height - PAGE_GUTTER - card.height;
  const below = target.bottom + GAP_TO_TARGET;
  if (below <= lowest) return below;
  const above = target.top - GAP_TO_TARGET - card.height;
  if (above >= PAGE_GUTTER) return above;
  return clamp(target.top + GAP_TO_TARGET, PAGE_GUTTER, lowest);
}

/** Where the card goes beside its target, kept on the page. It lines up with the target's starting edge, so right to left mirrors. */
export function placeCard(
  target: Box,
  card: CardSize,
  viewport: Viewport,
  isRightToLeft: boolean,
): { left: number; top: number } {
  const wantedLeft = isRightToLeft ? target.right - card.width : target.left;
  const left = clamp(wantedLeft, PAGE_GUTTER, viewport.width - PAGE_GUTTER - card.width);
  return { left, top: chooseTop(target, card, viewport) };
}
