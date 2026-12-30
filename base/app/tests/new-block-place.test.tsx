// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { overlaps, stackArea } from '../src/editor/area';
import { makeToyProject } from './editor-test-base';
import { addStageWindow, findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.getElementById('rbs-stage')?.remove();
});

function makeProject() {
  return makeToyProject(
    {
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.say', slots: { words: 'hi' } },
      b1: { name: 'toy.repeat', slots: { times: 4 } },
    },
    [
      { top: 'a1', x: 20, y: 20 },
      { top: 'b1', x: 20, y: 400 },
    ],
  );
}

function workspace(): HTMLElement {
  return screen.getByRole('tree', { name: /^Blocks/ });
}

async function waitForStacks(mounted: MountedEditor, count: number): Promise<void> {
  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(count);
  });
}

function stackAreas(mounted: MountedEditor) {
  return mounted.editor.layoutsFor(mounted.source.read()).map(stackArea);
}

function expectNoneOverlap(mounted: MountedEditor): void {
  const areas = stackAreas(mounted);
  const isOnAnother = areas.some((area, index) =>
    areas.slice(index + 1).some((other) => overlaps(area, other)),
  );
  expect(isOnAnother).toBe(false);
}

async function copyRepeat(): Promise<void> {
  findBlock('repeat 4').focus();
  fireEvent.keyDown(findBlock('repeat 4'), { key: 'c', ctrlKey: true });
  await Promise.resolve();
}

function pressPaste(): void {
  fireEvent.keyDown(workspace(), { key: 'v', ctrlKey: true });
}

function chooseFromMenu(block: string, item: string): void {
  fireEvent.contextMenu(findBlock(block), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
}

test('three pastes land in three places of their own', async () => {
  const mounted = await mountEditor(makeProject());
  await copyRepeat();

  for (const count of [3, 4, 5]) {
    pressPaste();
    await waitForStacks(mounted, count);
  }

  expectNoneOverlap(mounted);
});

test('a paste lands in the part of the workspace the stage leaves clear', async () => {
  const stage = { x: 380, y: 16, width: 400, height: 400 };
  addStageWindow(stage);
  const mounted = await mountEditor(makeProject());
  await copyRepeat();

  pressPaste();
  await waitForStacks(mounted, 3);

  const pasted = stackAreas(mounted).at(-1);
  expect(pasted?.right).toBeLessThanOrEqual(stage.x);
  expect(pasted?.left).toBeGreaterThanOrEqual(0);
});

test('Delete after a paste deletes the pasted block, not the one it was copied from', async () => {
  const mounted = await mountEditor(makeProject());
  await copyRepeat();
  pressPaste();
  await waitForStacks(mounted, 3);
  const pasted = mounted.source.read().stacks.at(-1)?.top ?? '';

  await waitFor(() => {
    expect(document.activeElement?.getAttribute('data-block')).toBe(pasted);
  });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Delete' });

  expect(mounted.source.read().stacks.map((stack) => stack.top)).toEqual(['a1', 'b1']);
});

test('several pasted blocks become the selection', async () => {
  const mounted = await mountEditor(makeProject());
  mounted.editor.view.setState({ selection: ['a1', 'b1'] });
  fireEvent.keyDown(workspace(), { key: 'c', ctrlKey: true });
  pressPaste();
  await waitForStacks(mounted, 4);

  const copies = mounted.source.read().stacks.slice(2);
  expect(mounted.editor.view.getState().selection).toEqual(copies.map((stack) => stack.top));
});

test('Duplicate twice from the menu puts two copies in two places, and chooses the new one', async () => {
  const mounted = await mountEditor(makeProject());

  chooseFromMenu('repeat 4', 'Duplicate');
  await waitForStacks(mounted, 3);
  chooseFromMenu('step 1', 'Duplicate');
  await waitForStacks(mounted, 4);
  mounted.editor.view.setState({ focus: undefined });
  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
  await waitForStacks(mounted, 5);

  expectNoneOverlap(mounted);
  const copy = mounted.source.read().stacks.at(-1)?.top;
  expect(mounted.editor.view.getState().focus).toEqual({ block: copy });
});

test('a block taken out twice in the same row lands clear of the first', async () => {
  const mounted = await mountEditor(makeProject());

  chooseFromMenu('step 1', 'Duplicate');
  await waitForStacks(mounted, 3);
  chooseFromMenu('step 1', 'Take out just this block');

  expectNoneOverlap(mounted);
});

test('the workspace menu has Paste even when this tab copied nothing, as another tab may have', async () => {
  await mountEditor(makeProject());

  fireEvent.contextMenu(workspace(), { clientX: 600, clientY: 300 });

  expect(screen.getByRole('menuitem', { name: 'Paste' })).toBeTruthy();
});

test('a block added with a tap lands clear of a stage in the top left corner', async () => {
  const stage = { x: 16, y: 16, width: 400, height: 300 };
  addStageWindow(stage);
  const mounted = await mountEditor(makeToyProject({}, []));

  const palettes = screen.getByRole('tree', { name: 'Palettes' });
  fireEvent.click(within(palettes).getByRole('treeitem', { name: /^repeat 4/ }));

  const [added] = stackAreas(mounted);
  expect(added?.left).toBeGreaterThan(stage.x + stage.width);
});
