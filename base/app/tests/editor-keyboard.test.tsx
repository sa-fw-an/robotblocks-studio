// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

// start → [a1, a2]
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

// Announcements and messages arrive a moment after the key.
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

test('the drawn workspace is one Tab stop: its first block', async () => {
  await mountEditor(project);

  const tabStops = within(screen.getByRole('tree', { name: /^Blocks/ }))
    .getAllByRole('treeitem')
    .filter((item) => item.getAttribute('tabindex') === '0');

  expect(tabStops).toEqual([findBlock('start')]);
});

test('Enter on a palette block picks it up in move mode, and Enter in the workspace drops it as one edit step', async () => {
  const mounted = await mountEditor(project);
  const user = userEvent.setup();

  paletteRow('stop').focus();
  await user.keyboard('{Enter}');
  await settle();
  expect(document.querySelector('.rbs-drop-mark')).not.toBeNull();
  await user.keyboard('{Enter}');

  const names = Object.values(mounted.source.read().blocks).map((block) => block.name);
  expect(names).toContain('toy.stop');
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(3);
});

test('Enter on a palette template picks up its whole stack, and Enter drops it as one edit step (04 §11.2)', async () => {
  const mounted = await mountEditor(project);
  const user = userEvent.setup();

  paletteRow('repeat a step: repeat 2, step 0').focus();
  await user.keyboard('{Enter}');
  await settle();
  expect(mounted.announcer.read().polite).toMatch(/^Moving repeat a step\./);
  await user.keyboard('{Enter}');

  const names = Object.values(mounted.source.read().blocks).map((block) => block.name);
  expect(names.filter((name) => name === 'toy.repeat')).toHaveLength(1);
  expect(names.filter((name) => name === 'toy.step')).toHaveLength(2);
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(3);
});

test('Delete on a focused block deletes it into the trash', async () => {
  const mounted = await mountEditor(project);
  const user = userEvent.setup();

  act(() => {
    findBlock('start').focus();
  });
  await user.keyboard('{ArrowRight}{Delete}');

  expect(mounted.source.read().blocks.a1).toBeUndefined();
  expect(mounted.editor.trash.getState().items).toHaveLength(1);
});

test('an Escape that closes a menu is marked as used, so the window does not also stop the run', async () => {
  await mountEditor(project);
  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });

  const wasLeftForOthers = fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

  expect(wasLeftForOthers).toBe(false);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('focus goes back to the slot when its picker closes', async () => {
  await mountEditor(project);
  const slot = screen.getByRole('button', { name: /^far: 1/ });
  const user = userEvent.setup();

  act(() => {
    slot.focus();
  });
  await user.keyboard('{Enter}');
  expect(screen.getByRole('dialog', { name: 'far' })).toBeTruthy();
  await user.keyboard('{Escape}');

  expect(screen.queryByRole('dialog', { name: 'far' })).toBeNull();
  expect(document.activeElement).toBe(slot);
});

test('focus goes back to the block when its menu closes', async () => {
  await mountEditor(project);
  const block = findBlock('step 1');
  act(() => {
    block.focus();
  });

  await userEvent.setup().keyboard('{Shift>}{F10}{/Shift}');
  expect(screen.getByRole('menu')).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

  expect(document.activeElement).toBe(block);
});

function paletteRow(name: string): HTMLElement {
  return within(screen.getByRole('tree', { name: 'Palettes' })).getByRole('treeitem', { name });
}

// The palette tree's rows in the Tab order: there is always exactly one (08 §13.3).
function paletteTabStops(): HTMLElement[] {
  const tree = screen.getByRole('tree', { name: 'Palettes' });
  return [...tree.querySelectorAll<HTMLElement>('[tabindex="0"]')];
}

test('P in the workspace goes to the palette, and arrow keys choose a block there', async () => {
  await mountEditor(project);
  const user = userEvent.setup();
  act(() => {
    findBlock('start').focus();
  });

  await user.keyboard('p');
  expect(document.activeElement).toBe(paletteRow('Toys'));
  await user.keyboard('{ArrowDown}{ArrowDown}');

  expect(document.activeElement).toBe(paletteRow('start'));
  expect(paletteTabStops()).toEqual([paletteRow('start')]);
});

test('the palette tree is one Tab stop, and the arrow keys stop at either end', async () => {
  await mountEditor(project);
  const user = userEvent.setup();
  act(() => {
    paletteRow('Toys').focus();
  });

  await user.keyboard('{ArrowUp}');
  expect(paletteTabStops()).toEqual([paletteRow('Toys')]);
  await user.keyboard('{End}');
  const last = paletteTabStops();
  await user.keyboard('{ArrowDown}');

  expect(paletteTabStops()).toEqual(last);
  expect(last).toHaveLength(1);
  expect(last).not.toEqual([paletteRow('Toys')]);
});
