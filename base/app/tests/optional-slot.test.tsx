// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

// A start with an optional name slot, holding one step.
function makeProject(name?: string) {
  const start = name === undefined ? { name: 'toy.start' } : { name: 'toy.start', slots: { name } };
  return makeToyProject(
    {
      go: { ...start, inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 } },
    },
    [{ top: 'go', x: 0, y: 0 }],
  );
}

function startBox(mounted: MountedEditor) {
  const box = mounted.editor
    .layoutsFor(mounted.source.read())[0]
    ?.boxes.find((found) => found.id === 'go');
  if (box === undefined) throw new Error('The start is not drawn');
  return box;
}

function chooseFromMenu(name: string, item: string): void {
  fireEvent.contextMenu(findBlock(name), { clientX: 10, clientY: 10 });
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
}

test('an optional slot holding its default is not drawn, so a Start has no empty name socket', async () => {
  const mounted = await mountEditor(makeProject());

  expect(startBox(mounted).slots).toEqual([]);
  expect(screen.queryByRole('button', { name: /^name:/ })).toBeNull();
});

test('an optional slot with a value shows, and the block is read out with it', async () => {
  const mounted = await mountEditor(makeProject('tune'));

  expect(startBox(mounted).slots.map((slot) => slot.slot)).toEqual(['name']);
  expect(findBlock('start tune')).toBeTruthy();
});

test('"Add name" in the block menu opens the picker for the hidden slot', async () => {
  const mounted = await mountEditor(makeProject());

  chooseFromMenu('start', 'Add name');

  expect(mounted.editor.view.getState().openPicker).toEqual({ block: 'go', slot: 'name' });
});

test('"Remove name" puts the default back, which hides the slot, as one undo step', async () => {
  const mounted = await mountEditor(makeProject('tune'));

  chooseFromMenu('start tune', 'Remove name');

  expect(mounted.source.read().blocks.go?.slots?.name).toBe('');
  mounted.source.undo();
  expect(mounted.source.read().blocks.go?.slots?.name).toBe('tune');
});

test('"Remove name" with a block plugged in puts that block beside the stack, as one undo step', async () => {
  const project = makeToyProject(
    {
      go: { name: 'toy.start', slots: { name: { block: 'w1' } } },
      w1: { name: 'toy.word' },
    },
    [{ top: 'go', x: 0, y: 0 }],
  );
  const mounted = await mountEditor(project);

  chooseFromMenu('start word', 'Remove name');

  expect(mounted.source.read().blocks.go?.slots?.name).toBe('');
  expect(mounted.source.read().stacks.map((stack) => stack.top)).toEqual(['go', 'w1']);
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(project);
});
