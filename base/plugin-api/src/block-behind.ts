import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

// Stop, the screen reader's messages, and a list a dialog box itself opened go on working while it asks something.
const GOES_ON_WORKING = '[data-works-behind-dialog], .rbs-dropdown-list';

// The dialog boxes open now, the newest last, and what waits behind it.
const openDialogs: HTMLElement[] = [];
const blocked = new Set<HTMLElement>();

// Every element beside the ones that go on working, as high up as possible.
function findBehind(parent: Element, dialog: Element): HTMLElement[] {
  return [...parent.children].flatMap((child) => {
    if (child === dialog || !(child instanceof HTMLElement)) return [];
    if (child.matches(GOES_ON_WORKING)) return [];
    if (child.querySelector(GOES_ON_WORKING) !== null) return findBehind(child, dialog);
    return child.inert ? [] : [child];
  });
}

// Starts again each time, so it stays right when a dialog box under another one closes first.
function blockBehindNewest(): void {
  for (const element of blocked) element.inert = false;
  blocked.clear();
  const newest = openDialogs.at(-1);
  if (newest === undefined) return;
  for (const element of findBehind(document.body, newest)) {
    element.inert = true;
    blocked.add(element);
  }
}

/** Blocks everything behind a dialog box until it closes, but not Stop: `inert` takes away presses, scrolling and Tab.
 * A layout effect, because it ends before the focus goes back, and an inert button can't take it. */
export function useBlockBehindDialog(dialog: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const layer = dialog.current;
    if (layer === null) return;
    openDialogs.push(layer);
    blockBehindNewest();
    // What is drawn while the question waits, like a banner, is blocked too, and so is Stop once it is Play again.
    const watch = new MutationObserver(blockBehindNewest);
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ['data-works-behind-dialog'],
    });
    return () => {
      watch.disconnect();
      openDialogs.splice(openDialogs.indexOf(layer), 1);
      blockBehindNewest();
    };
  }, [dialog]);
}
