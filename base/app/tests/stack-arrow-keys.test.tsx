// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.documentElement.dir = '';
});

// start → [a1, a2], and a loose repeat b1 to the right.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
    b1: { name: 'toy.repeat', slots: { times: 4 } },
  },
  [
    { top: 'go', x: 100, y: 100 },
    { top: 'b1', x: 400, y: 100 },
  ],
);

function placesOf(mounted: MountedEditor) {
  return mounted.source.read().stacks.map(({ top, x, y }) => ({ top, x, y }));
}

async function mountWithFocus(name: string): Promise<MountedEditor> {
  const mounted = await mountEditor(project);
  act(() => {
    findBlock(name).focus();
  });
  return mounted;
}

test("Shift + Down moves the focused block's whole stack 20 px down, as one undo step", async () => {
  const mounted = await mountWithFocus('step 1');

  await userEvent.setup().keyboard('{Shift>}{ArrowDown}{/Shift}');

  expect(placesOf(mounted)).toEqual([
    { top: 'go', x: 100, y: 120 },
    { top: 'b1', x: 400, y: 100 },
  ]);
  expect(document.activeElement).toBe(findBlock('step 1'));
  mounted.source.undo();
  expect(placesOf(mounted)[0]).toEqual({ top: 'go', x: 100, y: 100 });
});

test('Shift + arrows move every selected stack, and the focused one is left alone', async () => {
  const mounted = await mountWithFocus('step 1');
  act(() => {
    mounted.editor.view.setState({ selection: ['b1'] });
  });

  await userEvent.setup().keyboard('{Shift>}{ArrowLeft}{ArrowUp}{/Shift}');

  expect(placesOf(mounted)).toEqual([
    { top: 'go', x: 100, y: 100 },
    { top: 'b1', x: 380, y: 80 },
  ]);
});

test('plain arrows still move between blocks and leave every stack where it was', async () => {
  const mounted = await mountWithFocus('step 1');

  await userEvent.setup().keyboard('{ArrowDown}');

  expect(document.activeElement).toBe(findBlock('say hi'));
  expect(placesOf(mounted)[0]).toEqual({ top: 'go', x: 100, y: 100 });
});

test('right to left, Shift + Right moves the stack right on the mirrored screen', async () => {
  document.documentElement.dir = 'rtl';
  const mounted = await mountWithFocus('step 1');

  await userEvent.setup().keyboard('{Shift>}{ArrowRight}{/Shift}');

  // The mirrored world runs from right to left, so right on screen is back along it.
  expect(placesOf(mounted)[0]).toEqual({ top: 'go', x: 80, y: 100 });
});
