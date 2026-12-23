// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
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

function drag(element: Element, from: Point, to: Point): void {
  fireEvent.pointerDown(element, { ...MOUSE, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: to.x, clientY: to.y });
}

function tap(element: Element): void {
  drag(element, { x: 0, y: 0 }, { x: 0, y: 0 });
}

function select(mounted: MountedEditor, selection: string[]): void {
  act(() => {
    mounted.editor.view.setState({ selection });
  });
}

function press(words: string): void {
  fireEvent.click(screen.getByRole('button', { name: words }));
}

function stackTops(mounted: MountedEditor): string[] {
  return mounted.source.read().stacks.map((stack) => stack.top);
}

test('in select mode a tap on a block selected with the one above it takes both out', async () => {
  const mounted = await mountEditor(project);
  press('Select blocks');
  tap(findBlock('step 1'));

  tap(findBlock('say hi'));

  expect(mounted.editor.view.getState().selection).toEqual([]);
});

test('in select mode a tap on a value selects its block and opens no picker', async () => {
  const mounted = await mountEditor(project);
  press('Select blocks');
  const value = within(findBlock('step 1')).getByRole('button', { name: /^far/ });

  tap(value);
  fireEvent.click(value, { detail: 1 });

  expect(mounted.editor.view.getState().selection).toEqual(['a1']);
  expect(mounted.editor.view.getState().openPicker).toBeUndefined();
});

test('a box drawn over blocks inside a bigger one selects them, not the bigger one', async () => {
  const mounted = await mountEditor(project);
  const [stack] = mounted.editor.layoutsFor(project);
  const say = stack?.boxes.find((box) => box.id === 'a2');
  if (say === undefined) throw new Error('say hi is not drawn');
  press('Select blocks');

  const from = { x: say.x + say.width + 40, y: say.y + 8 };
  drag(screen.getByRole('tree', { name: /^Blocks/ }), from, { x: say.x + 4, y: say.y + 12 });

  expect(mounted.editor.view.getState().selection).toEqual(['a2']);
});

test('dragging a block selected with the one above it moves both', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['a1']);

  drag(findBlock('say hi'), { x: 0, y: 0 }, { x: 300, y: 200 });

  expect(stackTops(mounted)).toContain('a1');
  expect(mounted.source.read().blocks.a1?.next).toBe('a2');
});
