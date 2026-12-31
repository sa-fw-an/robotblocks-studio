// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makePulledOut } from '../src/editor/pull-out';
import { makeToyProject, makeToyWorld } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// start → step 7 → say hi; a loose repeat far to the right.
function makeProject() {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 7 }, next: 'a2' },
      a2: { name: 'toy.say', slots: { words: 'hi' } },
      b1: { name: 'toy.repeat', slots: { times: 4 } },
    },
    [
      { top: 'go', x: 0, y: 0 },
      { top: 'b1', x: 400, y: 0 },
    ],
  );
}

type Point = { x: number; y: number };

// A primary pointer, so a press an earlier test left open is let go first.
const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true };

function valueBox(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

// Where a slot is in the world, from the editor's own layout.
function slotPoint(mounted: MountedEditor, block: string, slot: string): Point {
  for (const stack of mounted.editor.layoutsFor(mounted.source.read())) {
    const found = stack.boxes
      .find((box) => box.id === block)
      ?.slots.find((box) => box.slot === slot);
    if (found !== undefined) return { x: stack.x + found.x + 2, y: stack.y + found.y + 2 };
  }
  throw new Error(`No slot ${slot} on ${block}`);
}

function press(element: HTMLElement, from: Point, to: Point): void {
  fireEvent.pointerDown(element, { ...MOUSE, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: to.x, clientY: to.y });
}

test('dragging a typed value out makes a value block holding it, and leaves the slot empty', async () => {
  const mounted = await mountEditor(makeProject());

  press(valueBox('far: 7'), { x: 0, y: 0 }, { x: 200, y: 300 });

  const project = mounted.source.read();
  const pulled = project.stacks.at(-1);
  expect(pulled).toMatchObject({ x: 200, y: 300 });
  expect(project.blocks[pulled?.top ?? '']).toEqual({ name: 'toy.number', slots: { value: 7 } });
  expect(project.blocks.a1?.slots?.far).toBeNull();
});

test('pulling a value out is one undo step', async () => {
  const mounted = await mountEditor(makeProject());
  const before = mounted.source.read();

  press(valueBox('far: 7'), { x: 0, y: 0 }, { x: 200, y: 300 });
  mounted.source.undo();

  expect(mounted.source.read()).toEqual(before);
  expect(mounted.source.canUndo()).toBe(false);
});

test('a tap on a value box still opens its picker and pulls nothing out', async () => {
  const mounted = await mountEditor(makeProject());

  press(valueBox('far: 7'), { x: 0, y: 0 }, { x: 1, y: 1 });
  fireEvent.click(valueBox('far: 7'), { detail: 1 });

  expect(mounted.editor.view.getState().openPicker).toEqual({ block: 'a1', slot: 'far' });
  expect(mounted.source.canUndo()).toBe(false);
});

test('a value dropped back on its own slot changes nothing', async () => {
  const mounted = await mountEditor(makeProject());

  press(valueBox('far: 7'), { x: 0, y: 0 }, slotPoint(mounted, 'a1', 'far'));

  expect(mounted.source.canUndo()).toBe(false);
});

test('a value pulled out onto the trash is deleted, and its slot is left empty', async () => {
  const mounted = await mountEditor(makeProject());

  press(valueBox('far: 7'), { x: 0, y: 0 }, { x: 920, y: 920 });

  const project = mounted.source.read();
  expect(project.blocks.a1?.slots?.far).toBeNull();
  expect(Object.keys(project.blocks)).toHaveLength(4);
});

test('a value no plain block holds drags its whole block instead', async () => {
  const mounted = await mountEditor(makeProject());

  press(valueBox('words: hi'), { x: 0, y: 0 }, { x: 300, y: 400 });

  const project = mounted.source.read();
  expect(project.stacks.at(-1)).toMatchObject({ top: 'a2' });
  expect(project.blocks.a2?.slots?.words).toBe('hi');
});

test('an empty slot has no value to pull out, so dragging it drags its whole block', async () => {
  const project = makeProject();
  project.blocks.a1 = { name: 'toy.step', slots: { far: null }, next: 'a2' };
  const mounted = await mountEditor(project);

  press(valueBox('far: empty'), { x: 0, y: 0 }, { x: 300, y: 400 });

  const after = mounted.source.read();
  expect(after.stacks.at(-1)).toMatchObject({ top: 'a1' });
  expect(Object.keys(after.blocks)).toHaveLength(4);
});

test('a pulled-out value block can be plugged into another slot', async () => {
  const mounted = await mountEditor(makeProject());
  press(valueBox('far: 7'), { x: 0, y: 0 }, { x: 200, y: 300 });
  const pulled = mounted.source.read().stacks.at(-1)?.top ?? '';
  const block = await waitFor(() => findBlock('number 7'));

  press(block, { x: 0, y: 0 }, slotPoint(mounted, 'b1', 'times'));

  expect(mounted.source.read().blocks.b1?.slots?.times).toEqual({ block: pulled });
});

// A long press is 500 ms.
const LONG_PRESS_WAIT_MS = 550;

test('a long press on a value box opens the block menu, and the click after it opens no picker', async () => {
  vi.useFakeTimers();
  const mounted = await mountEditor(makeProject());
  const touch = { ...MOUSE, pointerType: 'touch', clientX: 0, clientY: 0 };

  fireEvent.pointerDown(valueBox('far: 7'), touch);
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_WAIT_MS);
  });
  fireEvent.pointerUp(window, touch);
  fireEvent.click(valueBox('far: 7'), { detail: 1 });

  expect(screen.getByRole('menu')).toBeTruthy();
  expect(mounted.editor.view.getState().openPicker).toBeUndefined();
});

test('an item of a list is pulled out by itself, but a plain value block keeps its value', async () => {
  const project = makeToyProject(
    {
      s1: { name: 'toy.sum', slots: { items: [3, 5] } },
      n1: { name: 'toy.number', slots: { value: 7 } },
    },
    [
      { top: 's1', x: 0, y: 0 },
      { top: 'n1', x: 0, y: 100 },
    ],
  );
  const { registry } = (await makeToyWorld(project)).kernel;

  const item = makePulledOut(project, registry, {
    kind: 'slot',
    block: 's1',
    slot: 'items',
    index: 1,
  });
  const plain = makePulledOut(project, registry, { kind: 'slot', block: 'n1', slot: 'value' });

  expect(item?.kind === 'new' && Object.values(item.blocks)).toEqual([
    { name: 'toy.number', slots: { value: 5 } },
  ]);
  expect(plain).toBeUndefined();
});
