import { useState } from 'react';
import type { FocusEvent, KeyboardEvent, ReactNode } from 'react';
import { cellAfterKey } from '@rbs/plugin-api';

type KeyRowProps = {
  label: string;
  className: string;
  keyCount: number;
  // Draws the keys; the one at `tabStop` is the row's one Tab stop.
  children: (tabStop: number) => ReactNode;
};

function listButtons(row: HTMLElement): HTMLButtonElement[] {
  return [...row.querySelectorAll('button')];
}

/** A group of keys that is one Tab stop: Left and Right, Home and End move from key to key. */
export function KeyRow({ label, className, keyCount, children }: KeyRowProps): ReactNode {
  const [lastFocused, setLastFocused] = useState(0);
  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const row = event.currentTarget;
    const buttons = listButtons(row);
    const column = buttons.findIndex((button) => button === event.target);
    const size = { rows: 1, columns: buttons.length };
    const next = cellAfterKey(event.key, { row: 0, column }, size, false);
    if (next === undefined) return;
    event.preventDefault();
    buttons[next.column]?.focus();
  };
  return (
    <div
      // A piano has its low keys at the left in every language.
      dir="ltr"
      role="group"
      aria-label={label}
      className={className}
      onKeyDown={moveFocus}
      onFocus={(event: FocusEvent<HTMLDivElement>) => {
        const index = listButtons(event.currentTarget).findIndex((key) =>
          key.contains(event.target),
        );
        if (index >= 0) setLastFocused(index);
      }}
    >
      {children(Math.min(lastFocused, keyCount - 1))}
    </div>
  );
}
