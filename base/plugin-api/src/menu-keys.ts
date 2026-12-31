import type { KeyboardEvent } from 'react';

/** The rows of a menu that can hold the focus. */
export const MENU_ITEMS = '[role^="menuitem"]:not(:disabled)';

function itemAfterKey(key: string, index: number, count: number): number | undefined {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowUp') return index <= 0 ? count - 1 : index - 1;
  return undefined;
}

/** Moves the focus in an open menu, for its `onKeyDown`: the arrows wrap round, Home and End go to the ends. */
export function moveMenuFocus(event: KeyboardEvent<HTMLElement>): void {
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>(MENU_ITEMS)];
  const index = items.findIndex((item) => item === document.activeElement);
  const next = itemAfterKey(event.key, index, items.length);
  if (next === undefined) return;
  // The page must not scroll too.
  event.preventDefault();
  items[next]?.focus();
}
