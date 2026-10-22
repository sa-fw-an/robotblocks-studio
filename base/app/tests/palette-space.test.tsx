// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

function paletteSpace(): HTMLElement {
  return screen.getByRole('region', { name: 'Palettes' });
}

test('the palette button folds the palette bar away and back, and it is remembered for this user', async () => {
  const { written } = await showWindow();
  const button = within(paletteSpace()).getByRole('button', { name: 'Palettes' });

  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(paletteSpace().dataset.closed).toBe('true');
  expect(written.at(-1)).toEqual(['app.paletteBarClosed', true]);

  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
});

test('a folded palette bar stays folded the next time the window opens', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  expect(paletteSpace().dataset.closed).toBe('true');
});
