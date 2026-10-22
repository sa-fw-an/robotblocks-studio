// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

// One step block, its top just above the top edge of the workspace.
const nearTheTop = makeToyProject({ a1: { name: 'toy.step', slots: { far: 1 } } }, [
  { top: 'a1', x: 100, y: -10 },
]);

// A start block on screen, and a step block far below the bottom edge.
const farAway = makeToyProject(
  {
    go: { name: 'toy.start' },
    a1: { name: 'toy.step', slots: { far: 1 } },
  },
  [
    { top: 'go', x: 100, y: 100 },
    { top: 'a1', x: 100, y: 3000 },
  ],
);

test('tapping a value box near the top edge opens its picker without moving the view', async () => {
  const mounted = await mountEditor(nearTheTop);
  const before = mounted.editor.workspace.getState().camera;

  await userEvent.setup().click(screen.getByRole('button', { name: 'far: 1' }));

  expect(mounted.editor.workspace.getState().camera).toEqual(before);
  expect(mounted.editor.view.getState().openPicker).toEqual({ block: 'a1', slot: 'far' });
});

test('keyboard focus on a block off screen brings it into view', async () => {
  const mounted = await mountEditor(farAway);
  act(() => {
    findBlock('start').focus();
  });

  await userEvent.setup().keyboard('{Control>}{ArrowDown}{/Control}');

  expect(mounted.editor.view.getState().focus).toEqual({ block: 'a1' });
  expect(mounted.editor.workspace.getState().camera.y).toBeLessThan(-2000);
});
