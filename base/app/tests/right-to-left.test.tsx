// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { HiddenProblemNotice } from '../src/editor/hidden-problem';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

// The window puts the language's direction on the page; these tests do it by hand (09 §9.5).
beforeEach(() => {
  document.documentElement.dir = 'rtl';
});

afterEach(() => {
  cleanup();
  document.documentElement.dir = '';
});

const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0 };

function makeProject() {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.say', slots: { words: 'hi' } },
    },
    [{ top: 'go', x: 0, y: 0 }],
  );
}

test('"Right-to-left layout renders correctly": a dropped block is placed from the right edge of the workspace', async () => {
  const mounted = await mountEditor(makeProject());

  // The workspace is 800 px wide, so 700 px across the page is 100 px from its right edge.
  fireEvent.pointerDown(findBlock('step 1'), { ...MOUSE, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 700, clientY: 400 });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: 700, clientY: 400 });

  expect(mounted.source.read().stacks.at(-1)).toEqual({ top: 'a1', x: 100, y: 400 });
});

test('right to left, the dragged blocks are drawn mirrored under the pointer', async () => {
  await mountEditor(makeProject());

  fireEvent.pointerDown(findBlock('step 1'), { ...MOUSE, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 700, clientY: 400 });

  expect(screen.getByTestId('drag-ghost').style.transform).toBe(
    'translate(700px, 400px) scale(-1, 1)',
  );
  fireEvent.pointerUp(window, { ...MOUSE, clientX: 700, clientY: 400 });
});

test('right to left, dragging empty space to the right still moves the blocks to the right', async () => {
  const mounted = await mountEditor(makeProject());

  fireEvent.pointerDown(screen.getByRole('tree', { name: /^Blocks/ }), {
    ...MOUSE,
    clientX: 300,
    clientY: 300,
  });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 350, clientY: 300 });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: 350, clientY: 300 });

  // The mirrored world runs from right to left, so the view moves back along it.
  expect(mounted.editor.workspace.getState().camera.x).toBe(-50);
});

test('right to left, a failed block behind something on the right half of the page is out of view', async () => {
  const mounted = await mountEditor(makeProject());
  render(<HiddenProblemNotice editor={mounted.editor} showBlocks={() => undefined} />);
  const card = document.createElement('section');
  card.dataset.coversBlocks = '';
  card.getBoundingClientRect = () => DOMRect.fromRect({ x: 400, y: 0, width: 400, height: 300 });
  document.body.append(card);

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'pluginBug', params: {} });
  });

  expect(screen.getByText(/Problem in step/)).toBeTruthy();
  card.remove();
});
