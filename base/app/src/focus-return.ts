import { useEffect, useState } from 'react';

/** Brings focus back to what had it when a dialog, menu or picker opened, once it closes (09 §13.1). */
export function useFocusReturn(): void {
  // Read while drawing, before anything inside takes focus in its effect.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement) opener.focus();
    },
    [opener],
  );
}
