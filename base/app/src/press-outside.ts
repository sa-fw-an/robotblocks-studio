import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Closes a menu or panel when a press lands outside it, or the keyboard focus moves out of it. The button that
 * opened it, if given, counts as inside. */
export function useCloseOnPressOutside(
  inside: RefObject<HTMLElement | null>,
  close: () => void,
  opener?: HTMLElement | null,
): void {
  // Kept in a ref, so a panel that draws again with a new `close` keeps the one listener.
  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  });
  useEffect(() => {
    function closeIfOutside(event: PointerEvent | FocusEvent): void {
      if (!(event.target instanceof Node)) return;
      if (inside.current?.contains(event.target) === true) return;
      // While a dialog box asks something, the panel it came from waits with everything else.
      if (document.querySelector('.rbs-dialog-layer:not(.is-closing)') !== null) return;
      // A dropdown list a panel opened is drawn on the page, outside the panel, but still belongs to it.
      if (event.target instanceof Element && event.target.closest('.rbs-dropdown-list') !== null)
        return;
      // The opener toggles the panel itself, so a press on it must not close and reopen it.
      if (opener?.contains(event.target) === true) return;
      latestClose.current();
    }
    // Only a focus that was inside can leave, so a panel stays while the focus is still on its way in.
    function closeIfFocusLeft(event: FocusEvent): void {
      const cameFrom = event.relatedTarget;
      if (!(cameFrom instanceof Node)) return;
      if (inside.current?.contains(cameFrom) === true || opener?.contains(cameFrom) === true)
        closeIfOutside(event);
    }
    // Capture, so a press that a block or the workspace stops on its way still closes the panel.
    document.addEventListener('pointerdown', closeIfOutside, true);
    document.addEventListener('focusin', closeIfFocusLeft);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside, true);
      document.removeEventListener('focusin', closeIfFocusLeft);
    };
  }, [inside, opener]);
}
