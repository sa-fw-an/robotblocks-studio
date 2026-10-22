import { useEffect } from 'react';
import type { RefObject } from 'react';

/** Closes a menu or panel when a press lands outside it, and outside the button that opened it, if given (08 §10). */
export function useCloseOnPressOutside(
  inside: RefObject<HTMLElement | null>,
  close: () => void,
  opener?: HTMLElement | null,
): void {
  useEffect(() => {
    function closeIfOutside(event: PointerEvent): void {
      if (!(event.target instanceof Node)) return;
      if (inside.current?.contains(event.target) === true) return;
      // The opener toggles the panel itself, so a press on it must not close and reopen it.
      if (opener?.contains(event.target) === true) return;
      close();
    }
    // Capture, so a press that a block or the workspace stops on its way still closes the panel.
    document.addEventListener('pointerdown', closeIfOutside, true);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside, true);
    };
  }, [inside, close, opener]);
}
