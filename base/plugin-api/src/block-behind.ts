import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

// Stop and the screen reader's messages carry this, so they go on working while a dialog box asks something.
const WORKS_BEHIND = '[data-works-behind-dialog]';

// Every element beside the ones that go on working, as high up as possible.
function findBlocked(parent: Element, dialog: Element): HTMLElement[] {
  return [...parent.children].flatMap((child) => {
    if (child === dialog || !(child instanceof HTMLElement) || child.matches(WORKS_BEHIND))
      return [];
    if (child.querySelector(WORKS_BEHIND) !== null) return findBlocked(child, dialog);
    return child.inert ? [] : [child];
  });
}

/** Blocks everything behind a dialog box until it closes, but not Stop: `inert` takes away presses, scrolling and Tab.
 * A layout effect, because it ends before the focus goes back, and an inert button can't take it. */
export function useBlockBehind(dialog: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (dialog.current === null) return;
    const blocked = findBlocked(document.body, dialog.current);
    for (const element of blocked) element.inert = true;
    return () => {
      for (const element of blocked) element.inert = false;
    };
  }, [dialog]);
}
