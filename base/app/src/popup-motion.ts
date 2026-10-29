import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import type { Position } from '@rbs/plugin-api';
import type { ScreenBox } from './pickers/picker-place';

const PERCENT = 100;
const CLOSING_CLASS = 'is-closing';

function keepOnEdge(percent: number): number {
  return Math.min(PERCENT, Math.max(0, percent));
}

/** Where a popup grows from: the point that opened it, in percent of the popup's own box, kept inside the box (09 §8.3). */
export function growOrigin(trigger: Position, popup: ScreenBox): string {
  const x = keepOnEdge(((trigger.x - popup.left) / popup.width) * PERCENT);
  const y = keepOnEdge(((trigger.y - popup.top) / popup.height) * PERCENT);
  return `${x}% ${y}%`;
}

// The copy is only a picture of the closed popup: screen readers skip it, presses go through it, and it has no ids.
function makeClosingCopy(popup: HTMLElement): HTMLElement | undefined {
  const copy = popup.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return undefined;
  copy.classList.add(CLOSING_CLASS);
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('role');
  copy.removeAttribute('id');
  for (const named of copy.querySelectorAll('[id]')) named.removeAttribute('id');
  return copy;
}

// With less motion asked for, motion.css gives the copy no animation, so it goes at once.
function playClosing(copy: HTMLElement, parent: Node): void {
  parent.appendChild(copy);
  if (copy.getAnimations().length === 0) {
    copy.remove();
    return;
  }
  copy.addEventListener('animationend', (event) => {
    if (event.target === copy) copy.remove();
  });
}

/** Lets a popup contract back into what opened it as it closes. The real popup goes at once, so focus and keys never wait (09 §8.3). */
export function useContractOnClose(popupRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const popup = popupRef.current;
    if (popup === null) return;
    return () => {
      const parent = popup.parentNode;
      const copy = makeClosingCopy(popup);
      // React's strict mode runs this once without closing anything, so only a popup really taken away leaves a copy.
      queueMicrotask(() => {
        if (copy === undefined || parent === null || popup.isConnected) return;
        playClosing(copy, parent);
      });
    };
  }, [popupRef]);
}
