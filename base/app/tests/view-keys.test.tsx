// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.documentElement.dir = '';
});

// start → [a1], far from the top-left, so Home has to move the view.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 } },
  },
  [{ top: 'go', x: 2000, y: 1500 }],
);

async function mountWithFocus(): Promise<MountedEditor> {
  const mounted = await mountEditor(project);
  act(() => {
    findBlock('step 1').focus();
  });
  return mounted;
}

function cameraOf(mounted: MountedEditor) {
  return mounted.editor.workspace.getState().camera;
}

test('Alt + arrows pan the view without moving focus', async () => {
  const mounted = await mountWithFocus();
  const before = cameraOf(mounted);

  await userEvent.setup().keyboard('{Alt>}{ArrowRight}{ArrowDown}{/Alt}');

  expect(cameraOf(mounted).x).toBeLessThan(before.x);
  expect(cameraOf(mounted).y).toBeLessThan(before.y);
  expect(document.activeElement).toBe(findBlock('step 1'));
});

test('right to left, Alt + Right still brings in what was beyond the right edge', async () => {
  document.documentElement.dir = 'rtl';
  const mounted = await mountWithFocus();
  const before = cameraOf(mounted);

  await userEvent.setup().keyboard('{Alt>}{ArrowRight}{/Alt}');

  // The mirrored world runs from right to left, so the view moves forward along it.
  expect(cameraOf(mounted).x).toBeGreaterThan(before.x);
});

test('Ctrl Alt + zooms in, Ctrl Alt − zooms out, and Ctrl Alt 0 goes back to 100%', async () => {
  const mounted = await mountWithFocus();
  const user = userEvent.setup();

  await user.keyboard('{Control>}{Alt>}[Equal]{/Alt}{/Control}');
  expect(cameraOf(mounted).zoom).toBeGreaterThan(1);
  await user.keyboard('{Control>}{Alt>}[Minus][Minus]{/Alt}{/Control}');
  expect(cameraOf(mounted).zoom).toBeLessThan(1);
  await user.keyboard('{Control>}{Alt>}[Digit0]{/Alt}{/Control}');

  expect(cameraOf(mounted).zoom).toBe(1);
});

test('plain Ctrl + is left to the browser, so it does not zoom the workspace', async () => {
  const mounted = await mountWithFocus();

  await userEvent.setup().keyboard('{Control>}[Equal]{/Control}');

  expect(cameraOf(mounted).zoom).toBe(1);
});

test('Shift 1 is Home: it fits all blocks on screen', async () => {
  const mounted = await mountWithFocus();

  await userEvent.setup().keyboard('{Shift>}!{/Shift}');

  const camera = cameraOf(mounted);
  const shownLeft = 2000 * camera.zoom + camera.x;
  expect(shownLeft).toBeGreaterThanOrEqual(0);
  expect(shownLeft).toBeLessThan(800);
});

test('/ goes to the palette search box', async () => {
  await mountWithFocus();

  await userEvent.setup().keyboard('/');

  expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search blocks' }));
});
