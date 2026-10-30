// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Pretends the window is tablet-sized: narrower than a desktop, but not a phone (09 §4).
function fakeTabletScreen(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(max-width: 1023px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function paletteSpace(): HTMLElement {
  return screen.getByRole('region', { name: 'Palettes' });
}

function workspaceSpace(): HTMLElement {
  return screen.getByRole('main', { name: 'Workspace' });
}

test('the hide button folds the palette bar into a header bar in the workspace corner, remembered for this user', async () => {
  const { written } = await showWindow();

  fireEvent.click(within(paletteSpace()).getByRole('button', { name: 'Hide the palettes' }));

  expect(paletteSpace().dataset.closed).toBe('true');
  expect(written.at(-1)).toEqual(['app.paletteBarClosed', true]);
  const showButton = within(workspaceSpace()).getByRole('button', { name: 'Show the palettes' });
  expect(document.activeElement).toBe(showButton);
});

test('the folded palette bar is the same card header bar as a folded stage', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  const showButton = within(workspaceSpace()).getByRole('button', { name: 'Show the palettes' });
  const folded = showButton.closest('.rbs-card');
  expect(folded?.getAttribute('data-mode')).toBe('hidden');
  expect(folded?.querySelector('.rbs-card-header > .rbs-icon-palettes')).not.toBeNull();
  expect(folded?.querySelector('h2')?.textContent).toBe('Palettes');
  expect(showButton.dataset.tip).toBe('Show the palettes');
});

test('the show button brings the palette bar back, with focus on its hide button', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  fireEvent.click(within(workspaceSpace()).getByRole('button', { name: 'Show the palettes' }));

  expect(paletteSpace().dataset.closed).toBeUndefined();
  expect(document.activeElement).toBe(
    within(paletteSpace()).getByRole('button', { name: 'Hide the palettes' }),
  );
  expect(within(workspaceSpace()).queryByRole('button', { name: 'Show the palettes' })).toBeNull();
});

test('a folded palette bar stays folded the next time the window opens', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  expect(paletteSpace().dataset.closed).toBe('true');
});

test('hidden, the palette bar takes no room and is no longer a space F6 goes to', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  expect(paletteSpace().style.width).toBe('0px');
  expect(paletteSpace().hasAttribute('data-space')).toBe(false);
});

test('while the bar slides shut, its palettes keep their width, so they slide out whole', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true, 'app.paletteBarWidth': 300 } });

  const slide = paletteSpace().querySelector<HTMLElement>('.rbs-palette-slide');
  expect(slide?.style.width).toBe('300px');
});

test('the palette bar’s header row shows the palette icon and its name', async () => {
  await showWindow();

  const header = paletteSpace().querySelector('.rbs-card-header');
  expect(header?.firstElementChild?.classList.contains('rbs-icon-palettes')).toBe(true);
  expect(within(paletteSpace()).getByRole('heading', { name: 'Palettes' })).toBeTruthy();
});

const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0 };

function paletteEdge(): HTMLElement {
  return screen.getByRole('separator', { name: 'Palette bar width' });
}

test('the palette bar starts 256 px wide, with an edge that says its width', async () => {
  await showWindow();

  expect(paletteSpace().style.width).toBe('256px');
  expect(paletteEdge().getAttribute('aria-orientation')).toBe('vertical');
  expect(paletteEdge().getAttribute('aria-valuenow')).toBe('256');
});

test('the arrow keys widen and narrow the palette bar, and the width is remembered for this user', async () => {
  const { written } = await showWindow();

  fireEvent.keyDown(paletteEdge(), { key: 'ArrowRight' });
  expect(paletteSpace().style.width).toBe('272px');
  expect(written.at(-1)).toEqual(['app.paletteBarWidth', 272]);

  fireEvent.keyDown(paletteEdge(), { key: 'ArrowLeft' });
  expect(paletteEdge().getAttribute('aria-valuenow')).toBe('256');
});

test('right to left, the bar sits on the right, so the left arrow widens it', async () => {
  await showWindow();
  // The window sets the page's direction from its language, so this test sets it after.
  document.documentElement.dir = 'rtl';

  fireEvent.keyDown(paletteEdge(), { key: 'ArrowLeft' });
  document.documentElement.dir = '';

  expect(paletteSpace().style.width).toBe('272px');
});

test('dragging the edge resizes the bar as it moves, and stores only where the drag ends', async () => {
  const { written } = await showWindow();

  fireEvent.pointerDown(paletteEdge(), { ...MOUSE, clientX: 256 });
  fireEvent.pointerMove(paletteEdge(), { ...MOUSE, clientX: 300 });
  expect(paletteSpace().style.width).toBe('300px');
  expect(written).toEqual([]);

  fireEvent.pointerUp(paletteEdge(), { ...MOUSE, clientX: 320 });
  expect(written).toEqual([['app.paletteBarWidth', 320]]);
});

test('while the edge is dragged the bar says so, so it follows the pointer without sliding', async () => {
  await showWindow();

  fireEvent.pointerDown(paletteEdge(), { ...MOUSE, clientX: 256 });
  fireEvent.pointerMove(paletteEdge(), { ...MOUSE, clientX: 300 });
  expect(paletteSpace().dataset.resizing).toBe('true');

  fireEvent.pointerUp(paletteEdge(), { ...MOUSE, clientX: 300 });
  expect(paletteSpace().dataset.resizing).toBeUndefined();
});

test('the palette bar stays between its narrowest and widest', async () => {
  await showWindow({ stored: { 'app.paletteBarWidth': 9999 } });
  expect(paletteSpace().style.width).toBe('440px');

  fireEvent.pointerDown(paletteEdge(), { ...MOUSE, clientX: 440 });
  fireEvent.pointerMove(paletteEdge(), { ...MOUSE, clientX: 0 });
  expect(paletteSpace().style.width).toBe('200px');
});

test('a double-click on the edge puts the bar back to its starting width', async () => {
  const { written } = await showWindow({ stored: { 'app.paletteBarWidth': 320 } });
  expect(paletteSpace().style.width).toBe('320px');

  fireEvent.doubleClick(paletteEdge());
  expect(paletteSpace().style.width).toBe('256px');
  expect(written.at(-1)).toEqual(['app.paletteBarWidth', null]);
});

test('a folded palette bar has no edge to drag', async () => {
  await showWindow({ stored: { 'app.paletteBarClosed': true } });

  expect(screen.queryByRole('separator')).toBeNull();
});

test('Ctrl/Cmd B hides the palette bar and shows it again, and it is remembered for this user', async () => {
  const { written } = await showWindow();

  fireEvent.keyDown(document.body, { key: 'b', metaKey: true });
  expect(paletteSpace().dataset.closed).toBe('true');
  expect(written.at(-1)).toEqual(['app.paletteBarClosed', true]);

  fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });
  expect(paletteSpace().dataset.closed).toBeUndefined();
});

test('hiding the bar with the keys while focus is in it moves focus to the show button', async () => {
  await showWindow();
  paletteSpace().focus();

  fireEvent.keyDown(paletteSpace(), { key: 'b', ctrlKey: true });

  expect(document.activeElement).toBe(
    within(workspaceSpace()).getByRole('button', { name: 'Show the palettes' }),
  );
});

test('a tablet keeps its own palette bar width, apart from a desktop’s', async () => {
  fakeTabletScreen();
  const { written } = await showWindow({ stored: { 'app.paletteBarWidth': 400 } });
  expect(paletteSpace().style.width).toBe('208px');

  fireEvent.keyDown(paletteEdge(), { key: 'ArrowRight' });

  expect(written.at(-1)).toEqual(['app.paletteBarTabletWidth', 224]);
});

test('on a tablet the palette bar stops at a narrower widest, to leave room for blocks', async () => {
  fakeTabletScreen();
  await showWindow({ stored: { 'app.paletteBarTabletWidth': 9999 } });

  expect(paletteSpace().style.width).toBe('320px');
  expect(paletteEdge().getAttribute('aria-valuemax')).toBe('320');
});
