// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true };
const LOOSE_BLOCK = { name: 'toy.step', slots: { far: 9 } };
const LOOSE_STACK = { top: 'c1', x: 0, y: 300 };

function mountTwoStacks(): Promise<MountedEditor> {
  const blocks = { b1: { name: 'toy.repeat', slots: { times: 4 } }, c1: LOOSE_BLOCK };
  return mountEditor(makeToyProject(blocks, [{ top: 'b1', x: 400, y: 0 }, LOOSE_STACK]));
}

// Holds a block 5 px in from its corner, and takes it to a point.
function hold(name: string, to: { x: number; y: number }): void {
  fireEvent.pointerDown(findBlock(name), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: to.x, clientY: to.y });
}

// As when someone else in a Live room deletes it.
async function removeLooseBlock(mounted: MountedEditor): Promise<void> {
  await act(async () => {
    mounted.source.apply({
      label: 'toy.remove',
      source: 'user',
      changes: [
        { kind: 'removeStack', index: 1, stack: LOOSE_STACK },
        { kind: 'removeBlock', id: 'c1', block: LOOSE_BLOCK },
      ],
      focus: [],
    });
    await Promise.resolve();
  });
}

test('a drag goes on when another block is deleted, and drops where it is let go', async () => {
  const mounted = await mountTwoStacks();
  hold('repeat 4', { x: 300, y: 600 });

  await removeLooseBlock(mounted);
  expect(screen.queryByTestId('drag-ghost')).not.toBeNull();
  fireEvent.pointerUp(window, { ...MOUSE, clientX: 300, clientY: 600 });

  expect(mounted.source.read().stacks).toEqual([{ top: 'b1', x: 295, y: 595 }]);
});

test('a drag lets go of a spot on a block that is deleted', async () => {
  const mounted = await mountTwoStacks();
  const loose = mounted.editor.layoutsFor(mounted.source.read())[1]?.boxes[0];
  hold('repeat 4', { x: 5, y: LOOSE_STACK.y + (loose?.height ?? 0) + 5 });
  expect(mounted.editor.workspace.getState().drag?.target).toBeDefined();

  await removeLooseBlock(mounted);

  expect(mounted.editor.workspace.getState().drag?.target).toBeUndefined();
});

test('a drag ends when the held block itself is deleted', async () => {
  const mounted = await mountTwoStacks();
  hold('step 9', { x: 300, y: 600 });
  expect(screen.queryByTestId('drag-ghost')).not.toBeNull();

  await removeLooseBlock(mounted);

  expect(screen.queryByTestId('drag-ghost')).toBeNull();
  expect(findBlock('repeat 4')).toBeTruthy();
});
