// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PickerPanel } from '../src/pickers/picker-panel';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function matchOnly(matchingQueries: string[]): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matchingQueries.includes(query),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function showPanel(onTapAway: () => void = () => {}): HTMLElement {
  const slotBox = { left: 100, top: 100, width: 40, height: 30 };
  render(
    <PickerPanel
      label="how far"
      closeLabel="Close"
      slotBox={slotBox}
      onTapAway={onTapAway}
      onEscape={() => {}}
    >
      <hr />
    </PickerPanel>,
  );
  return screen.getByRole('dialog', { name: 'how far' });
}

test('"Pickers open as bottom sheets" on a phone', () => {
  fakePhoneScreen();

  const panel = showPanel();

  expect(panel.classList.contains('is-sheet')).toBe(true);
  expect(panel.style.top).toBe('');
});

test('on a laptop the picker opens next to its slot', () => {
  matchOnly([]);

  const panel = showPanel();

  expect(panel.classList.contains('is-sheet')).toBe(false);
  expect(panel.style.top).not.toBe('');
});

test('the sheet has a close button that ends the picker like a tap away', () => {
  fakePhoneScreen();
  const onTapAway = vi.fn();
  showPanel(onTapAway);

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));

  expect(onTapAway).toHaveBeenCalledOnce();
});

test("pulling the sheet's handle down closes it; a small pull does not", () => {
  fakePhoneScreen();
  const onTapAway = vi.fn();
  const handle = showPanel(onTapAway).querySelector('.rbs-picker-handle');
  if (handle === null) throw new Error('The sheet has no handle');

  fireEvent.pointerDown(handle, { clientY: 500, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientY: 520, pointerId: 1 });
  expect(onTapAway).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle, { clientY: 500, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientY: 580, pointerId: 1 });
  expect(onTapAway).toHaveBeenCalledOnce();
});

test('on a laptop the picker has no handle or close button', () => {
  matchOnly([]);

  showPanel();

  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});
