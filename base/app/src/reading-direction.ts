/** True when the element sits in a right-to-left page. The window and the blocks are then mirrored (08 §4.3, 09 §9.5). */
export function isRightToLeft(element: Element | null): boolean {
  return element?.closest('[dir]')?.getAttribute('dir') === 'rtl';
}

const MIRRORED_KEYS: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

/** The key as it would be in a left-to-right page: in right-to-left, Left and Right swap, so they follow the mirrored picture (08 §4.3). */
export function keyAsLeftToRight(event: {
  key: string;
  currentTarget: EventTarget | null;
}): string {
  const element = event.currentTarget instanceof Element ? event.currentTarget : null;
  if (!isRightToLeft(element)) return event.key;
  return MIRRORED_KEYS[event.key] ?? event.key;
}

/** How far a point on the page is from a box's starting edge: its left edge, or its right edge when mirrored. */
export function distanceFromStart(box: DOMRect, pageX: number, isMirrored: boolean): number {
  return isMirrored ? box.right - pageX : pageX - box.left;
}

/** A box's starting edge on the page: its left edge, or its right edge when mirrored. */
export function startEdge(box: DOMRect, isMirrored: boolean): number {
  return isMirrored ? box.right : box.left;
}
