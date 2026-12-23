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

function select(mounted: MountedEditor, selection: string[]): void {
  act(() => {
    mounted.editor.view.setState({ selection });
  });
}

function bar(words: string): HTMLElement {
  return screen.getByRole('group', { name: words });
}

function press(words: string): void {
  fireEvent.click(screen.getByRole('button', { name: words }));
}

function stackTops(mounted: MountedEditor): string[] {
  return mounted.source.read().stacks.map((stack) => stack.top);
}

test('the bar says how many blocks are selected, and offers what can be done with them', async () => {
  const mounted = await mountEditor(project);
  expect(screen.queryByRole('group', { name: /selected/ })).toBeNull();

  select(mounted, ['b1', 'c1']);

  const names = within(bar('2 blocks selected'))
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));
  expect(names).toEqual(['Duplicate', 'Copy', 'Cut', 'Delete', 'Clear selection']);
});

test('Delete in the bar trashes the selection as one undo step, and the workspace gets the focus', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['b1', 'c1']);

  press('Delete');

  expect(stackTops(mounted)).toEqual(['go']);
  expect(mounted.editor.trash.getState().items).toHaveLength(2);
  expect(mounted.editor.elements.workspace?.contains(document.activeElement)).toBe(true);
  mounted.source.undo();
  expect(stackTops(mounted)).toEqual(['go', 'b1', 'c1']);
  expect(mounted.source.canUndo()).toBe(false);
});

test('the Delete key works while a button of the bar has the focus', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['b1', 'c1']);

  fireEvent.keyDown(screen.getByRole('button', { name: 'Copy' }), { key: 'Delete' });

  expect(stackTops(mounted)).toEqual(['go']);
});

test('select mode with nothing selected says how to select, and Done leaves it', async () => {
  const mounted = await mountEditor(project);

  press('Select blocks');
  expect(bar('Tap blocks, or drag a box around them')).toBeDefined();
  press('Done');

  expect(mounted.editor.workspace.getState().isSelecting).toBe(false);
});

test('Escape clears the selection first, then leaves select mode', async () => {
  const mounted = await mountEditor(project);
  press('Select blocks');
  select(mounted, ['b1']);

  fireEvent.keyDown(findBlock('start'), { key: 'Escape' });
  expect(mounted.editor.view.getState().selection).toEqual([]);
  expect(mounted.editor.workspace.getState().isSelecting).toBe(true);
  fireEvent.keyDown(findBlock('start'), { key: 'Escape' });

  expect(mounted.editor.workspace.getState().isSelecting).toBe(false);
});

test('the menu of a selected block deletes every selected block', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['b1', 'c1']);

  fireEvent.contextMenu(findBlock('repeat 4'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete the selected blocks' }));

  expect(stackTops(mounted)).toEqual(['go']);
});

test('the menu of a block outside the selection stays its own', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['b1', 'c1']);

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });

  expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeDefined();
});

test('after Copy in the bar the workspace has the focus, so the paste keys work at once', async () => {
  const mounted = await mountEditor(project);
  select(mounted, ['b1']);
  screen.getByRole('button', { name: 'Copy' }).focus();

  press('Copy');

  expect(mounted.editor.elements.workspace?.contains(document.activeElement)).toBe(true);
});

test('select mode shows no hint in an empty workspace, where there is nothing to tap', async () => {
  const mounted = await mountEditor(makeToyProject({}, []));

  act(() => {
    mounted.editor.workspace.setState({ isSelecting: true });
  });

  expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
});
