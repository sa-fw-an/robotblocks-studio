import { useEffect, useRef } from 'react';

type Kept = { button: Element; place: number };

// The pressed button while its row is there and it can still be pressed, or else the first that can be, in that row or
// in the one that took its place.
function findNearest(rows: readonly Element[], { button, place }: Kept): HTMLElement | null {
  const ownRow = rows.find((row) => row.contains(button));
  if (ownRow !== undefined && button instanceof HTMLElement && !button.matches(':disabled')) {
    return button;
  }
  const row = ownRow ?? rows[Math.min(place, rows.length - 1)];
  return (
    row?.querySelector<HTMLElement>('.planet-row-moves .rbs-icon-button:not(:disabled)') ?? null
  );
}

/** Keeps the keyboard's place in a list whose rows move or go. Call `keepFocus` when a row's button is pressed: once
 * `items` is the changed list, that button has the focus again, or the nearest one that can still be pressed. */
export function useKeptFocus(items: readonly unknown[]) {
  const list = useRef<HTMLOListElement>(null);
  const kept = useRef<Kept>(null);
  const findRows = () => [...(list.current?.children ?? [])];
  useEffect(() => {
    // A row that moves loses the focus to the page's body. Someone who went on meanwhile keeps their place.
    if (kept.current === null || document.activeElement !== document.body) return;
    // Without rows left, the page takes it, so Escape still works.
    const page = document.querySelector<HTMLElement>('.planet-page');
    (findNearest(findRows(), kept.current) ?? page)?.focus();
  }, [items]);
  const keepFocus = () => {
    const button = document.activeElement;
    const place = findRows().findIndex((row) => row.contains(button));
    kept.current = button === null || place === -1 ? null : { button, place };
  };
  return { list, keepFocus };
}
