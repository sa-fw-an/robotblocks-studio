import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

const CLOSING_CLASS = 'is-closing';

// The copy is only a picture of the closed popup: screen readers skip it, presses go through it, and it has
// no ids or roles, so nothing that looks for a dialog finds it while it fades.
function makeClosingCopy(popup: HTMLElement): HTMLElement | undefined {
  const copy = popup.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return undefined;
  copy.classList.add(CLOSING_CLASS);
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('role');
  copy.removeAttribute('id');
  for (const named of copy.querySelectorAll('[id]')) named.removeAttribute('id');
  for (const part of copy.querySelectorAll('[role]')) part.removeAttribute('role');
  return copy;
}

// With less motion asked for, motion.css gives the copy no animation, so it goes at once.
function playClosing(copy: HTMLElement, parent: Node): void {
  parent.appendChild(copy);
  const motions = copy.getAnimations().map((motion) => motion.finished);
  if (motions.length === 0) {
    copy.remove();
    return;
  }
  // Turning a phone can cancel the animation, which then never ends, so a cancelled one takes the copy away too.
  void Promise.allSettled(motions).then(() => {
    copy.remove();
  });
}

/** Lets a popup contract back into what opened it as it closes. The real popup goes at once, so focus and keys never wait. */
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
