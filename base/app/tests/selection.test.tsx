// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

// start → [a1, a2]; a loose repeat b1 to the right, and a loose say c1 below.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
    b1: { name: 'toy.repeat', slots: { times: 4 } },
    c1: { name: 'toy.say', slots: { words: 'bye' } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'b1', x: 400, y: 0 },
    { top: 'c1', x: 0, y: 300 },
  ],
);

type Point = { x: number; y: number };

const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0 };

function press(element: Element, from: Point, to: Point, shiftKey = false): void {
  fireEvent.pointerDown(element, { ...MOUSE, shiftKey, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: to.x, clientY: to.y });
}

function shiftClick(name: string): void {
  press(findBlock(name), { x: 0, y: 0 }, { x: 0, y: 0 }, true);
}

function pressKey(key: string, withCommand = false): void {
  fireEvent.keyDown(findBlock('start'), { key, ctrlKey: withCommand });
}

function selectedNames(): string[] {
  return within(screen.getByRole('tree', { name: /^Blocks/ }))
    .getAllByRole('treeitem')
    .filter((item) => item.getAttribute('aria-selected') === 'true')
    .map((item) => item.getAttribute('aria-label')?.split(',')[0] ?? '');
}

// Announcements and pastes arrive a moment after the key.
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function stackAt(mounted: MountedEditor, top: string): Point | undefined {
  const stack = mounted.source.read().stacks.find((candidate) => candidate.top === top);
  return stack === undefined ? undefined : { x: stack.x, y: stack.y };
}

test('Shift-click selects a block and the blocks below it, without running it', async () => {
  const mounted = await mountEditor(project);

  shiftClick('step 1');

  expect(selectedNames()).toEqual(['step 1', 'say hi']);
  expect(mounted.ranStacks).toEqual([]);
});

test('Shift-click on a selected block takes it out of the selection', async () => {
  await mountEditor(project);
  shiftClick('repeat 4');

  shiftClick('repeat 4');

  expect(selectedNames()).toEqual([]);
});

test('in select mode a tap selects instead of running', async () => {
  const mounted = await mountEditor(project);
  const selectButton = screen.getByRole('button', { name: 'Select blocks' });

  fireEvent.click(selectButton);
  press(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 0, y: 0 });

  expect(selectButton.getAttribute('aria-pressed')).toBe('true');
  expect(selectedNames()).toEqual(['repeat 4']);
  expect(mounted.ranStacks).toEqual([]);
});

test('Ctrl A selects every block, and the screen reader hears how many', async () => {
  const mounted = await mountEditor(project);

  pressKey('a', true);
  await settle();

  expect(selectedNames()).toHaveLength(5);
  expect(mounted.announcer.read().polite).toBe('5 blocks selected');
});

test('Shift-drag on empty space draws a box and selects the stacks it touches', async () => {
  await mountEditor(project);

  press(screen.getByRole('tree', { name: /^Blocks/ }), { x: -10, y: 290 }, { x: 50, y: 320 }, true);

  expect(selectedNames()).toEqual(['say bye']);
});

test('Escape clears the selection and says so', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  await settle();

  pressKey('Escape');
  await settle();

  expect(selectedNames()).toEqual([]);
  expect(mounted.announcer.read().polite).toBe('Selection cleared');
});

test('Delete removes everything selected as one undo step, and puts each part in the trash', async () => {
  const mounted = await mountEditor(project);
  const before = mounted.source.read();
  pressKey('a', true);

  pressKey('Delete');

  expect(mounted.source.read().stacks).toEqual([]);
  expect(mounted.editor.trash.getState().items).toHaveLength(3);
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(before);
  expect(mounted.source.canUndo()).toBe(false);
});

test('dragging a selected block moves every selected block together, as one undo step', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  shiftClick('say bye');

  press(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 100, y: 50 });

  expect(stackAt(mounted, 'b1')).toEqual({ x: 100, y: 50 });
  expect(stackAt(mounted, 'c1')).toEqual({ x: -300, y: 350 });
  mounted.source.undo();
  expect(stackAt(mounted, 'b1')).toEqual({ x: 400, y: 0 });
  expect(mounted.source.canUndo()).toBe(false);
});

test('blocks dragged together never snap, even dropped right on a spot', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  shiftClick('say bye');
  const underSayHi = { x: 0, y: 60 };

  press(findBlock('repeat 4'), { x: 0, y: 0 }, underSayHi);

  expect(mounted.source.read().blocks.a2?.next).toBeUndefined();
  expect(stackAt(mounted, 'b1')).toEqual(underSayHi);
});

test('a selection copied and pasted keeps its layout', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  shiftClick('say bye');

  pressKey('c', true);
  fireEvent.keyDown(screen.getByRole('tree', { name: /^Blocks/ }), { key: 'v', ctrlKey: true });
  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(5);
  });

  const [pastedRepeat, pastedSay] = mounted.source.read().stacks.slice(3);
  expect(pastedSay?.x).toBe((pastedRepeat?.x ?? 0) - 400);
  expect(pastedSay?.y).toBe((pastedRepeat?.y ?? 0) + 300);
});

test('Ctrl X cuts the selection as one undo step', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  shiftClick('say bye');
  await settle();

  pressKey('x', true);
  await settle();

  expect(mounted.source.read().stacks.map((stack) => stack.top)).toEqual(['go']);
  expect(mounted.editor.workspace.getState().clipboard).toContain('toy.repeat');
  expect(mounted.announcer.read().polite).toBe('Cut the selected blocks');
  mounted.source.undo();
  expect(mounted.source.read().stacks).toHaveLength(3);
});

test('Ctrl D duplicates the selection as one undo step, and the copies become the selection', async () => {
  const mounted = await mountEditor(project);
  shiftClick('repeat 4');
  shiftClick('say bye');

  pressKey('d', true);
  await settle();

  const copies = mounted.source.read().stacks.slice(3);
  expect(copies.map((stack) => ({ x: stack.x, y: stack.y }))).toEqual([
    { x: 420, y: 20 },
    { x: 20, y: 320 },
  ]);
  expect(mounted.editor.view.getState().selection).toEqual(copies.map((stack) => stack.top));
  mounted.source.undo();
  expect(mounted.source.read().stacks).toHaveLength(3);
});

test('with nothing selected, Delete still deletes just the focused block', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    findBlock('step 1').focus();
  });

  fireEvent.keyDown(findBlock('step 1'), { key: 'Delete' });

  expect(mounted.source.read().blocks.a1).toBeUndefined();
  expect(mounted.source.read().blocks.a2).toBeDefined();
});
