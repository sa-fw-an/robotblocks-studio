import { useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { keyAsLeftToRight } from '../reading-direction';

/** Opens or closes the row with this key. */
export type ToggleRow = (key: string, isOpen: boolean) => void;

// Only letters and digits jump to a row, so keys like `/` and `!` still reach the editor (08 §13.3).
const TYPED_LETTER = /^[\p{L}\p{N}]$/u;

// The focused row, every row shown, and where the focused row sits among them.
type TreePlace = { row: HTMLElement; rows: HTMLElement[]; index: number };

function rowOf(target: EventTarget): HTMLElement | undefined {
  if (!(target instanceof HTMLElement)) return undefined;
  return target.closest<HTMLElement>('[role="treeitem"]') ?? undefined;
}

// Rows under a closed row are not drawn, so every row on the page is one the user can reach.
function shownRows(tree: HTMLElement): HTMLElement[] {
  return [...tree.querySelectorAll<HTMLElement>('[role="treeitem"]')];
}

function levelOf(row: HTMLElement): number {
  return Number(row.getAttribute('aria-level'));
}

function isClosed(row: HTMLElement): boolean {
  return row.getAttribute('aria-expanded') === 'false';
}

function openOrGoIn(row: HTMLElement, next: HTMLElement | undefined, toggle: ToggleRow): void {
  if (isClosed(row)) toggle(row.dataset.key ?? '', true);
  else if (row.getAttribute('aria-expanded') === 'true') next?.focus();
}

// The rows are one flat list, so a row's parent is the nearest row above it that sits one level up.
function closeOrGoOut(row: HTMLElement, rowsAbove: HTMLElement[], toggle: ToggleRow): void {
  if (row.getAttribute('aria-expanded') === 'true') {
    toggle(row.dataset.key ?? '', false);
    return;
  }
  rowsAbove.findLast((above) => levelOf(above) < levelOf(row))?.focus();
}

// Up, down, Home and End move the focus; they stop at either end.
function moveFocus(key: string, { rows, index }: TreePlace): boolean {
  const moveTo: Record<string, number> = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    Home: 0,
    End: rows.length - 1,
  };
  const target = moveTo[key];
  if (target === undefined) return false;
  rows[target]?.focus();
  return true;
}

// Right opens or goes in, left closes or goes out, and Enter or Space opens and closes.
function openOrClose(key: string, { row, rows, index }: TreePlace, toggle: ToggleRow): boolean {
  if (key === 'ArrowRight') openOrGoIn(row, rows[index + 1], toggle);
  else if (key === 'ArrowLeft') closeOrGoOut(row, rows.slice(0, index), toggle);
  else if ((key === 'Enter' || key === ' ') && row.hasAttribute('aria-expanded')) {
    toggle(row.dataset.key ?? '', isClosed(row));
  } else return false;
  return true;
}

// `*` opens every closed row beside this one: the rows at its level, up to the next row above that level.
function openSiblings({ row, rows, index }: TreePlace, toggle: ToggleRow): void {
  const level = levelOf(row);
  const start = rows.findLastIndex((other, at) => at < index && levelOf(other) < level) + 1;
  const after = rows.findIndex((other, at) => at > index && levelOf(other) < level);
  const family = rows.slice(start, after === -1 ? rows.length : after);
  for (const sibling of family) {
    if (levelOf(sibling) === level && isClosed(sibling)) toggle(sibling.dataset.key ?? '', true);
  }
}

// A typed letter moves to the next row whose words start with it, going round to the top.
function jumpToTyped(letter: string, { rows, index }: TreePlace): boolean {
  const after = [...rows.slice(index + 1), ...rows.slice(0, index)];
  const typed = letter.toLocaleLowerCase();
  const found = after.find((row) => row.textContent.trim().toLocaleLowerCase().startsWith(typed));
  found?.focus();
  return found !== undefined;
}

// The keys typed on their own, with no Ctrl, Cmd or Alt: `*` and the letters.
function pressTypedKey(event: KeyboardEvent, place: TreePlace, toggle: ToggleRow): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.key === '*') {
    openSiblings(place, toggle);
    return true;
  }
  return TYPED_LETTER.test(event.key) && jumpToTyped(event.key, place);
}

/** The WAI-ARIA tree keys: arrows, Home and End move, open and close; Enter or Space toggles; `*` opens a row's siblings; a letter jumps to a row. */
export function pressTreeKey(event: KeyboardEvent<HTMLElement>, toggle: ToggleRow): void {
  const row = rowOf(event.target);
  if (row === undefined) return;
  const rows = shownRows(event.currentTarget);
  const place = { row, rows, index: rows.indexOf(row) };
  // In a right-to-left language the tree opens towards the left (09 §9).
  const key = keyAsLeftToRight(event);
  const wasUsed =
    moveFocus(key, place) || openOrClose(key, place, toggle) || pressTypedKey(event, place, toggle);
  if (wasUsed) event.preventDefault();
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
