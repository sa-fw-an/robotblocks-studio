/** Where a card sits inside the workspace, in pixels from its top-left corner, and its size. A card whose height
    follows its width, like the stage card, has no height of its own. */
export type CardPlace = { x: number; y: number; width: number; height?: number };

/** The size of the workspace a card must stay inside. */
export type AreaSize = { width: number; height: number };

/** How a drag changes the place it started from, given how far the pointer moved. */
export type PlaceChange = (start: CardPlace, moveX: number, moveY: number) => CardPlace;

/** The size of the workspace a card sits in. */
export function measureArea(card: HTMLElement): AreaSize {
  const area = card.parentElement;
  return { width: area?.clientWidth ?? 0, height: area?.clientHeight ?? 0 };
}

/** The value kept between smallest and biggest; when biggest is below smallest, smallest wins. */
export function clamp(value: number, smallest: number, biggest: number): number {
  return Math.min(Math.max(value, smallest), Math.max(smallest, biggest));
}
