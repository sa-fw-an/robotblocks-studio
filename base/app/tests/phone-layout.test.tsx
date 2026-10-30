// @vitest-environment happy-dom
import { act, cleanup, fireEvent, renderHook, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { usePhoneView } from '../src/window/use-phone-view';
import { showWindow } from './window-setup';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Pretends the browser matches only the media queries listed.
function matchOnly(matchingQueries: string[]): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matchingQueries.includes(query),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function windowRoot(): HTMLElement {
  const root = document.querySelector<HTMLElement>('.rbs-window');
  if (root === null) throw new Error('The window is not drawn');
  return root;
}

function bottomBar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Views' });
}

test('on a phone there is one bottom bar with Palettes, then the Blocks, Stage and Panels tabs', async () => {
  fakePhoneScreen();

  await showWindow();

  const tabs = within(bottomBar()).getAllByRole('tab');
  expect(tabs.map((tab) => tab.textContent)).toEqual(['Blocks', 'Stage', 'Panels']);
  expect(within(bottomBar()).getByRole('button', { name: 'Palettes' })).toBeTruthy();
  expect(screen.queryByText('Works best on a bigger screen')).toBeNull();
});

test('a tab shows its own area, one at a time', async () => {
  fakePhoneScreen();
  await showWindow();

  fireEvent.click(screen.getByRole('tab', { name: 'Stage' }));

  expect(windowRoot().dataset.phoneView).toBe('stage');
  expect(screen.getByRole('tab', { name: 'Stage' }).getAttribute('aria-selected')).toBe('true');
});

test('the Palettes button opens the drawer over the blocks', async () => {
  fakePhoneScreen();
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Panels' }));

  fireEvent.click(screen.getByRole('button', { name: 'Palettes' }));

  expect(windowRoot().dataset.palettes).toBe('open');
  expect(windowRoot().dataset.phoneView).toBe('blocks');
  expect(screen.getByRole('button', { name: 'Palettes' }).getAttribute('aria-expanded')).toBe(
    'true',
  );
});

test('the palette drawer slides away as soon as a drag starts', () => {
  const { result, rerender } = renderHook(({ isDragging }) => usePhoneView(isDragging), {
    initialProps: { isDragging: false },
  });
  act(() => {
    result.current.togglePalettes();
  });
  expect(result.current.isPaletteOpen).toBe(true);

  rerender({ isDragging: true });

  expect(result.current.isPaletteOpen).toBe(false);
});

test('on a phone the status items show in the Panels tab, not in a second bottom bar', async () => {
  fakePhoneScreen();

  await showWindow();

  const panels = screen.getByRole('complementary', { name: 'Panels' });
  expect(within(panels).getByRole('contentinfo', { name: 'Status' })).toBeTruthy();
});

test('on a phone "Show me" in the Panels tab switches to the Blocks tab', async () => {
  fakePhoneScreen();
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Panels' }));

  fireEvent.click(screen.getByRole('button', { name: 'Problem in swim — Show me' }));

  expect(windowRoot().dataset.phoneView).toBe('blocks');
});

test('on a phone the stage fills its tab: it has no hide button and is remembered for phones', async () => {
  fakePhoneScreen();
  const shown = await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));

  expect(screen.queryByRole('button', { name: 'Hide the stage' })).toBeNull();
  expect(shown.written.findLast(([name]) => name === 'app.stageCard.phone')?.[1]).toEqual({
    mode: 'full',
  });
});

test('on a laptop there is no bottom bar, and the status bar sits at the bottom', async () => {
  matchOnly([]);

  await showWindow();

  expect(screen.queryByRole('navigation', { name: 'Views' })).toBeNull();
  expect(windowRoot().dataset.phoneView).toBeUndefined();
  expect(windowRoot().lastElementChild?.getAttribute('aria-label')).toBe('Status');
});
