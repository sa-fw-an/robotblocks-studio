// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PickerPanel } from '../src/pickers/picker-panel';
import { PHONE_QUERY } from '../src/window/layout-size';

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

function showPanel(): HTMLElement {
  const slotBox = { left: 100, top: 100, width: 40, height: 30 };
  render(
    <PickerPanel label="how far" slotBox={slotBox} onTapAway={() => {}} onEscape={() => {}}>
      <hr />
    </PickerPanel>,
  );
  return screen.getByRole('dialog', { name: 'how far' });
}

test('"Pickers open as bottom sheets" on a phone', () => {
  matchOnly([PHONE_QUERY]);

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
