// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cell, showPhraseMaker } from './show-phrase-maker';

beforeEach(() => {
  // The page has no layout here, so the test says which cell the pointer is over.
  HTMLElement.prototype.setPointerCapture = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const MOUSE = { button: 0, pointerId: 1, pointerType: 'mouse' };
const FINGER = { button: 0, pointerId: 1, pointerType: 'touch' };

function moveOver(from: HTMLElement, to: HTMLElement, pointer: object): void {
  document.elementFromPoint = () => to;
  fireEvent.pointerMove(from, pointer);
}

function isPressed(row: string, note: number): boolean {
  return cell(row, note).getAttribute('aria-pressed') === 'true';
}

test('a drag marks every cell on its way, also the ones a fast drag skips', async () => {
  await showPhraseMaker();
  const first = cell('sol 4', 1);

  fireEvent.pointerDown(first, MOUSE);
  moveOver(first, cell('sol 4', 4), MOUSE);
  fireEvent.pointerUp(first, MOUSE);
  fireEvent.click(first);

  expect([1, 2, 3, 4, 5].map((note) => isPressed('sol 4', note))).toEqual([
    true,
    true,
    true,
    true,
    false,
  ]);
});

test('a drag that starts on a marked cell unmarks', async () => {
  await showPhraseMaker();
  fireEvent.click(cell('sol 4', 1));
  fireEvent.click(cell('sol 4', 2));

  fireEvent.pointerDown(cell('sol 4', 1), MOUSE);
  moveOver(cell('sol 4', 1), cell('sol 4', 2), MOUSE);
  fireEvent.pointerUp(cell('sol 4', 1), MOUSE);

  expect(isPressed('sol 4', 1) || isPressed('sol 4', 2)).toBe(false);
});

test('a finger that moves at once paints nothing, and one that holds first paints', async () => {
  await showPhraseMaker();
  vi.useFakeTimers();
  const first = cell('sol 4', 1);

  fireEvent.pointerDown(first, FINGER);
  moveOver(first, cell('sol 4', 2), FINGER);
  fireEvent.pointerCancel(first, FINGER);
  expect(isPressed('sol 4', 2)).toBe(false);

  fireEvent.pointerDown(first, FINGER);
  act(() => {
    vi.advanceTimersByTime(400);
  });
  moveOver(first, cell('sol 4', 2), FINGER);
  fireEvent.pointerUp(first, FINGER);
  expect(isPressed('sol 4', 1) && isPressed('sol 4', 2)).toBe(true);
});

test('Shift with an arrow key paints the next cell like the one it leaves', async () => {
  await showPhraseMaker();
  fireEvent.click(cell('sol 4', 1));

  fireEvent.keyDown(cell('sol 4', 1), { key: 'ArrowRight', shiftKey: true });

  expect(isPressed('sol 4', 2)).toBe(true);
  expect(document.activeElement).toBe(cell('sol 4', 2));
});

test('dragging the end of a note value makes the note longer', async () => {
  await showPhraseMaker();
  const end = screen.getByRole('button', { name: 'Note 1, 1/4' }).nextElementSibling;
  if (end === null) throw new Error('The note has no end to drag');

  // A whole note is 192 px wide, so 48 px more is a 1/4 more.
  fireEvent.pointerDown(end, { ...MOUSE, clientX: 100 });
  fireEvent.pointerMove(end, { ...MOUSE, clientX: 148 });
  fireEvent.pointerUp(end, { ...MOUSE, clientX: 148 });

  expect(screen.getByRole('button', { name: 'Note 1, 1/2' })).toBeTruthy();
});

test('the + and - keys on a cell change the length of its note', async () => {
  await showPhraseMaker();

  fireEvent.keyDown(cell('sol 4', 1), { key: '+' });
  expect(screen.getByRole('button', { name: 'Note 1, 3/8' })).toBeTruthy();
  fireEvent.keyDown(cell('sol 4', 1), { key: '-' });

  expect(screen.getByRole('button', { name: 'Note 1, 1/4' })).toBeTruthy();
});
