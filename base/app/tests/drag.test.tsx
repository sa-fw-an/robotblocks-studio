// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { endDrag } from '../src/editor/drag-control';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

// start → [a1, a2]; a loose step b1 far to the right.
function makeProject() {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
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

// happy-dom has no layout, so the pressed block's box starts at 0, 0 and the grab point is the press point.
function drag(element: HTMLElement, from: Point, to: Point): void {
  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };
  fireEvent.pointerDown(element, { ...pointer, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(window, { ...pointer, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(window, { ...pointer, clientX: to.x, clientY: to.y });
}

// Where a spot under a block is in the world, from the editor's own layout.
function pointUnder(mounted: MountedEditor, id: string): Point {
  const project = mounted.source.read();
  for (const stack of mounted.editor.layoutsFor(project)) {
    const box = stack.boxes.find((candidate) => candidate.id === id);
    if (box !== undefined) return { x: stack.x + box.x, y: stack.y + box.y + box.height };
  }
  throw new Error(`No block ${id}`);
}

test('One drag = one undo step.', async () => {
  const mounted = await mountEditor(makeProject());
  const before = mounted.source.read();

  drag(findBlock('repeat 4'), { x: 10, y: 10 }, { x: 110, y: 210 });

  expect(mounted.source.read().stacks[1]).toEqual({ top: 'b1', x: 100, y: 200 });
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(before);
  expect(mounted.source.canUndo()).toBe(false);
});

// iPhone Safari sends every event of a touch to the element first touched, even once a drag has taken it off the page.
test('a finger drag still drops the block when its moves go only to the block it pressed', async () => {
  const mounted = await mountEditor(makeProject());
  const pressed = findBlock('repeat 4');
  const finger = { pointerId: 3, pointerType: 'touch', button: 0, isPrimary: true };

  fireEvent.pointerDown(pressed, { ...finger, clientX: 10, clientY: 10 });
  fireEvent.pointerMove(pressed, { ...finger, clientX: 110, clientY: 210 });
  expect(pressed.isConnected).toBe(false);
  fireEvent.pointerUp(pressed, { ...finger, clientX: 110, clientY: 210 });

  expect(mounted.source.read().stacks[1]).toEqual({ top: 'b1', x: 100, y: 200 });
});

test('a block dropped near a spot snaps there', async () => {
  const mounted = await mountEditor(makeProject());
  const spot = pointUnder(mounted, 'a2');

  drag(findBlock('repeat 4'), { x: 5, y: 5 }, { x: spot.x + 10, y: spot.y + 8 });

  expect(mounted.source.read().blocks.a2?.next).toBe('b1');
});

test('dragging a block from the middle of a stack takes the blocks below it', async () => {
  const mounted = await mountEditor(makeProject());

  drag(findBlock('step 1'), { x: 0, y: 0 }, { x: 300, y: 400 });

  const project = mounted.source.read();
  expect(project.blocks.go?.inside).toBeUndefined();
  expect(project.stacks.at(-1)).toEqual({ top: 'a1', x: 300, y: 400 });
  expect(project.blocks.a1?.next).toBe('a2');
});

test('a short press is a tap: it runs the stack and moves nothing', async () => {
  const mounted = await mountEditor(makeProject());

  drag(findBlock('say hi'), { x: 0, y: 0 }, { x: 2, y: 1 });

  expect(mounted.ranStacks).toEqual(['go']);
  expect(mounted.source.canUndo()).toBe(false);
});

test('a press whose pointerup was lost does not block the next press', async () => {
  const mounted = await mountEditor(makeProject());
  const mouse = { pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true };

  fireEvent.pointerDown(findBlock('say hi'), { ...mouse, clientX: 0, clientY: 0 });
  fireEvent.pointerDown(findBlock('say hi'), { ...mouse, clientX: 0, clientY: 0 });
  fireEvent.pointerUp(window, { ...mouse, clientX: 0, clientY: 0 });

  expect(mounted.ranStacks).toEqual(['go']);
});

test('the empty trash says so under a trash icon', async () => {
  await mountEditor(makeProject());

  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  const empty = screen.getByText('The trash is empty.');
  expect(empty.querySelector('svg.rbs-icon-trash')?.getAttribute('aria-hidden')).toBe('true');
});

test('a deleted stack in the trash has a Restore button with the undo icon', async () => {
  await mountEditor(makeProject());

  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 920, y: 920 });
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  const restore = screen.getByRole('button', { name: 'Restore' });
  expect(restore.querySelector('svg.rbs-icon-undo')).not.toBeNull();
});

test('blocks dropped on the trash are deleted, and Restore puts them back', async () => {
  const mounted = await mountEditor(makeProject());

  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 920, y: 920 });
  expect(mounted.source.read().blocks.b1).toBeUndefined();

  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));
  fireEvent.click(screen.getByRole('button', { name: 'Restore' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(2);
  });
  const restored = mounted.source.read().stacks.at(-1);
  expect(restored).toMatchObject({ x: 400, y: 0 });
  const top = mounted.source.read().blocks[restored?.top ?? ''];
  expect(top).toEqual({ name: 'toy.repeat', slots: { times: 4 } });
  expect(mounted.editor.trash.getState().items).toEqual([]);
});

test('the trash says "1 block" for one deleted block, not "1 blocks"', async () => {
  await mountEditor(makeProject());

  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 920, y: 920 });
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));

  expect(screen.getByText('1 block')).toBeTruthy();
});

test('undoing a delete takes it back out of the trash', async () => {
  const mounted = await mountEditor(makeProject());
  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 920, y: 920 });

  mounted.source.undo();
  await Promise.resolve();

  expect(mounted.editor.trash.getState().items).toEqual([]);
});

test('opening another project empties the trash, which belongs to one project', async () => {
  const mounted = await mountEditor(makeProject());
  const otherProject = mounted.program.save();
  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 920, y: 920 });

  mounted.program.open(otherProject);
  await Promise.resolve();

  expect(mounted.editor.trash.getState().items).toEqual([]);
});

test('a drag that leaves the workspace is cancelled and makes no edit step', async () => {
  const mounted = await mountEditor(makeProject());

  drag(findBlock('repeat 4'), { x: 0, y: 0 }, { x: 700, y: 2000 });

  expect(mounted.source.canUndo()).toBe(false);
});

// One stack of 200 steps, far 0 to far 199.
function makeTallStack() {
  const blocks = Object.fromEntries(
    [...Array(200).keys()].map((index) => {
      const next = index < 199 ? { next: `s${index + 1}` } : {};
      return [`s${index}`, { name: 'toy.step', slots: { far: index }, ...next }];
    }),
  );
  return makeToyProject(blocks, [{ top: 's0', x: 0, y: 0 }]);
}

test('dragging a tall stack draws only the ghost blocks that can be on screen', async () => {
  await mountEditor(makeTallStack());
  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 0, clientY: 0 };

  fireEvent.pointerDown(findBlock('step 0'), pointer);
  fireEvent.pointerMove(window, { ...pointer, clientX: 50, clientY: 50 });

  const pictures = screen.getByTestId('drag-ghost').querySelectorAll('.rbs-block');
  expect(pictures.length).toBeGreaterThan(0);
  expect(pictures.length).toBeLessThan(200);
});

// A primary pointer, so a press an earlier test left open is let go first.
const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true };

test('while dragging near a spot, the blocks below it move down to make room', async () => {
  const mounted = await mountEditor(makeProject());
  const topBefore = findBlock('say hi').style.top;
  const spot = pointUnder(mounted, 'a1');

  fireEvent.pointerDown(findBlock('repeat 4'), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: spot.x + 10, clientY: spot.y + 8 });

  await waitFor(() => {
    expect(findBlock('say hi').style.top).not.toBe(topBefore);
  });
  expect(document.querySelector('.rbs-block.is-preview')).not.toBeNull();
  expect(mounted.source.canUndo()).toBe(false);
});

test('a dragged block leaves its place while it is away from any spot', async () => {
  await mountEditor(makeProject());

  fireEvent.pointerDown(findBlock('repeat 4'), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 300, clientY: 500 });

  await waitFor(() => {
    expect(document.querySelector('[data-block="b1"]')).toBeNull();
  });
});

// Adds a step as the last edit, so an undo takes it off the page.
function addLooseStep(mounted: MountedEditor): void {
  mounted.source.apply({
    label: 'toy.add',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'c1', block: { name: 'toy.step', slots: { far: 9 } } },
      { kind: 'addStack', index: 2, stack: { top: 'c1', x: 0, y: 300 } },
    ],
    focus: ['c1'],
  });
}

test('a block that goes while another is dragged ends the drag, and the rest stays drawn', async () => {
  const mounted = await mountEditor(makeProject());
  await act(async () => {
    addLooseStep(mounted);
    await Promise.resolve();
  });
  fireEvent.pointerDown(findBlock('repeat 4'), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 300, clientY: 500 });

  await act(async () => {
    mounted.source.undo();
    await Promise.resolve();
  });
  fireEvent.pointerUp(window, { ...MOUSE, clientX: 300, clientY: 500 });

  expect(screen.queryByTestId('drag-ghost')).toBeNull();
  expect(findBlock('repeat 4')).toBeTruthy();
  expect(mounted.source.read().stacks[1]).toEqual({ top: 'b1', x: 400, y: 0 });
});

test('dropping blocks the project refuses still ends the drag', async () => {
  const mounted = await mountEditor(makeProject());
  fireEvent.pointerDown(findBlock('repeat 4'), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 300, clientY: 500 });
  mounted.editor.source.apply = () => {
    throw new Error('Refused');
  };

  const drop = new PointerEvent('pointerup', { ...MOUSE, clientX: 300, clientY: 500 });
  expect(() => {
    endDrag(mounted.editor, drop);
  }).toThrow('Refused');

  expect(mounted.editor.workspace.getState().drag).toBeUndefined();
});

test('Escape lets go of a drag wherever the focus is, and goes no further', async () => {
  const mounted = await mountEditor(makeProject());
  const heard = vi.fn();
  window.addEventListener('keydown', heard);
  fireEvent.pointerDown(findBlock('repeat 4'), { ...MOUSE, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(window, { ...MOUSE, clientX: 300, clientY: 500 });

  fireEvent.keyDown(document.body, { key: 'Escape' });
  window.removeEventListener('keydown', heard);

  expect(mounted.editor.workspace.getState().drag).toBeUndefined();
  expect(heard).not.toHaveBeenCalled();
});
