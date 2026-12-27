import { useEffect } from 'react';
import type { RefObject } from 'react';

/** Moves the focus to the first button of the group that still works, when the one just pressed turned off. The page would lose the focus otherwise. */
export function useKeepFocus(group: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const { activeElement } = document;
    if (!(activeElement instanceof HTMLButtonElement) || !activeElement.disabled) return;
    if (group.current?.contains(activeElement) !== true) return;
    group.current.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  });
}
