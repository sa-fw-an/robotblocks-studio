import { useEffect, useRef } from 'react';

let openerOfLastClosed: Element | null = null;

/** Brings focus back to what had it when a dialog, menu or picker opened, once it closes. Focus that has already moved
 * on, to the next button or to a dialog box that opened meanwhile, stays where it is. */
export function useFocusReturn(): void {
  // Read while drawing, before anything inside takes focus in its effect.
  const opener = useRef(document.activeElement);
  useEffect(() => {
    // It took the place of a dialog that has just closed, so it goes back to what opened that one.
    if (opener.current?.isConnected === false) opener.current = openerOfLastClosed;
    return () => {
      openerOfLastClosed = opener.current;
      if (document.activeElement !== document.body) return;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);
}
