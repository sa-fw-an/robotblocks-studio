// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

const FLOATING = {
  'app.paletteCard.desktop': { isFloating: true, place: { x: 40, y: 30, width: 300, height: 400 } },
};

function paletteSpace(): HTMLElement {
  return screen.getByRole('region', { name: 'Palettes' });
}

function workspaceSpace(): HTMLElement {
  return screen.getByRole('main', { name: 'Workspace' });
}

function paletteButton(name: string): HTMLElement {
  return within(paletteSpace()).getByRole('button', { name });
}

test('the pop out button floats the palette bar over the workspace, remembered for this layout', async () => {
  const { written } = await showWindow();

  fireEvent.click(paletteButton('Pop out the palettes'));

  expect(workspaceSpace().contains(paletteSpace())).toBe(true);
  expect(paletteSpace().dataset.mode).toBe('card');
  // happy-dom lays nothing out, so the workspace has no height and the card starts at its lowest.
  expect(written.at(-1)).toEqual([
    'app.paletteCard.desktop',
    { isFloating: true, place: { x: 16, y: 16, width: 256, height: 160 } },
  ]);
  expect(document.activeElement).toBe(paletteButton('Dock the palettes in the side bar'));
});

test('a floating palette bar opens floating next time, in its remembered place and size', async () => {
  await showWindow({ stored: FLOATING });

  const style = paletteSpace().style;
  expect([style.left, style.top, style.width, style.height]).toEqual([
    '40px',
    '30px',
    '300px',
    '400px',
  ]);
  expect(screen.queryByRole('separator', { name: 'Palette bar width' })).toBeNull();
});

test('the dock button puts the palette bar back in its side bar, and keeps its floating place', async () => {
  const { written } = await showWindow({ stored: FLOATING });

  fireEvent.click(paletteButton('Dock the palettes in the side bar'));

  expect(workspaceSpace().contains(paletteSpace())).toBe(false);
  expect(written.at(-1)).toEqual([
    'app.paletteCard.desktop',
    { isFloating: false, place: { x: 40, y: 30, width: 300, height: 400 } },
  ]);
  expect(document.activeElement).toBe(paletteButton('Pop out the palettes'));
});

test('arrow keys on the floating bar’s title move it, and Shift and arrow keys make it taller', async () => {
  const { written } = await showWindow({ stored: FLOATING });
  Object.defineProperty(workspaceSpace(), 'clientWidth', { value: 1000 });
  Object.defineProperty(workspaceSpace(), 'clientHeight', { value: 600 });
  const title = within(paletteSpace()).getByRole('heading', { name: 'Palettes' });

  fireEvent.keyDown(title, { key: 'ArrowRight' });
  expect(written.at(-1)?.[1]).toEqual({
    isFloating: true,
    place: { x: 56, y: 30, width: 300, height: 400 },
  });

  fireEvent.keyDown(title, { key: 'ArrowDown', shiftKey: true });
  expect(paletteSpace().style.height).toBe('416px');
});

test('hiding a floating palette bar folds it into the header bar, and showing floats it again', async () => {
  await showWindow({ stored: FLOATING });

  fireEvent.click(paletteButton('Hide the palettes'));
  fireEvent.click(within(workspaceSpace()).getByRole('button', { name: 'Show the palettes' }));

  expect(paletteSpace().dataset.mode).toBe('card');
  expect(document.activeElement).toBe(paletteButton('Hide the palettes'));
});
