import { useEffect, useState } from 'react';

/** Brings focus back to what had it when a dialog, menu or picker opened, once it closes. Focus that has already moved
 * on, to the next button or to a dialog box that opened meanwhile, stays where it is. */
export function useFocusReturn(): void {
  // Read while drawing, before anything inside takes focus in its effect.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (document.activeElement !== document.body) return;
      if (opener instanceof HTMLElement) opener.focus();
    },
    [opener],
  );
}
