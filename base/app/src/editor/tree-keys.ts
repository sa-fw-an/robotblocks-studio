import { useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';

/** Opens or closes the row with this key. */
export type ToggleRow = (key: string, isOpen: boolean) => void;

function rowOf(target: EventTarget): HTMLElement | undefined {
  if (!(target instanceof HTMLElement)) return undefined;
  return target.closest<HTMLElement>('[role="treeitem"]') ?? undefined;
}

// Rows under a closed row are not drawn, so every row on the page is one the user can reach.
function shownRows(tree: HTMLElement): HTMLElement[] {
  return [...tree.querySelectorAll<HTMLElement>('[role="treeitem"]')];
}

// In a right-to-left language the tree opens towards the left (09 §9).
function arrowMeaning(key: string, tree: HTMLElement): string {
  if (getComputedStyle(tree).direction !== 'rtl') return key;
  if (key === 'ArrowRight') return 'ArrowLeft';
  return key === 'ArrowLeft' ? 'ArrowRight' : key;
}

function openOrGoIn(row: HTMLElement, next: HTMLElement | undefined, toggle: ToggleRow): void {
  const key = row.dataset.key ?? '';
  if (row.getAttribute('aria-expanded') === 'false') toggle(key, true);
  else if (row.getAttribute('aria-expanded') === 'true') next?.focus();
}

function levelOf(row: HTMLElement): number {
  return Number(row.getAttribute('aria-level'));
}

// The rows are one flat list, so a row's parent is the nearest row above it that sits one level up.
function closeOrGoOut(row: HTMLElement, rowsAbove: HTMLElement[], toggle: ToggleRow): void {
  if (row.getAttribute('aria-expanded') === 'true') {
    toggle(row.dataset.key ?? '', false);
    return;
  }
  rowsAbove.findLast((above) => levelOf(above) < levelOf(row))?.focus();
}

/** The WAI-ARIA tree keys: up and down move, right opens or goes in, left closes or goes out, Enter or Space toggles. */
export function pressTreeKey(event: KeyboardEvent<HTMLElement>, toggle: ToggleRow): void {
  const tree = event.currentTarget;
  const row = rowOf(event.target);
  if (row === undefined) return;
  const rows = shownRows(tree);
  const index = rows.indexOf(row);
  const isToggleKey = event.key === 'Enter' || event.key === ' ';
  const key = arrowMeaning(event.key, tree);
  const moveTo: Record<string, number> = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    Home: 0,
    End: rows.length - 1,
  };
  const target = moveTo[key];
  if (target !== undefined) rows[target]?.focus();
  else if (key === 'ArrowRight') openOrGoIn(row, rows[index + 1], toggle);
  else if (key === 'ArrowLeft') closeOrGoOut(row, rows.slice(0, index), toggle);
  else if (isToggleKey && row.hasAttribute('aria-expanded')) {
    toggle(row.dataset.key ?? '', row.getAttribute('aria-expanded') === 'false');
  } else return;
  event.preventDefault();
}

/** One row of the tree is in the Tab order at a time: the last one focused, or else the first (08 §13.3). */
export function useRovingRow(shownKeys: string[]) {
  const [focusedKey, setFocusedKey] = useState<string | undefined>(undefined);
  const tabKey =
    focusedKey !== undefined && shownKeys.includes(focusedKey) ? focusedKey : shownKeys[0];
  function noticeFocus(event: FocusEvent<HTMLElement>): void {
    const key = rowOf(event.target)?.dataset.key;
    if (key !== undefined) setFocusedKey(key);
  }
  return { tabKey, noticeFocus };
}
