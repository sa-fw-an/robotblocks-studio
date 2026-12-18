import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Closes a menu or panel when a press lands outside it, and outside the button that opened it, if given. */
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
    function closeIfOutside(event: PointerEvent): void {
      if (!(event.target instanceof Node)) return;
      if (inside.current?.contains(event.target) === true) return;
      // A dialog box or a dropdown list a panel opened is drawn on the page, outside the panel, but still belongs to it.
      if (
        event.target instanceof Element &&
        event.target.closest('.rbs-dialog-layer, .rbs-dropdown-list') !== null
      )
        return;
      // The opener toggles the panel itself, so a press on it must not close and reopen it.
      if (opener?.contains(event.target) === true) return;
      latestClose.current();
    }
    // Capture, so a press that a block or the workspace stops on its way still closes the panel.
    document.addEventListener('pointerdown', closeIfOutside, true);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside, true);
    };
  }, [inside, opener]);
}
