// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const emptyProject = makeToyProject({}, []);

function paletteTree(): HTMLElement {
  return screen.getByRole('tree', { name: 'Palettes' });
}

function row(name: string): HTMLElement {
  return within(paletteTree()).getByRole('treeitem', { name: new RegExp(`^${name}`) });
}

// The blocks shown in the palette tree, by the words a screen reader reads for each.
function shownBlocks(tree = paletteTree()): string[] {
  return [...tree.querySelectorAll('.rbs-palette-name')].map((name) => name.textContent);
}

function pressRow(name: string): void {
  fireEvent.click(row(name));
}

test('the palettes are a tree: plugins open to palettes, and the first palette starts open', async () => {
  await mountEditor(emptyProject);

  expect(row('Toys').getAttribute('aria-expanded')).toBe('true');
  expect(row('Moves').getAttribute('aria-expanded')).toBe('true');
  expect(row('Sums').getAttribute('aria-expanded')).toBe('false');
  expect(shownBlocks()).toContain('repeat 4');
});

test('a tap on a palette row opens it to show its blocks, and a second tap closes it', async () => {
  await mountEditor(emptyProject);

  pressRow('Sums');
  expect(shownBlocks()).toEqual(expect.arrayContaining(['+ 0 0', 'word', 'and no no', 'sum 0 0']));

  pressRow('Sums');
  expect(shownBlocks()).not.toContain('word');
});

test('opening a palette scrolls its row to the top of the bar, so its blocks show at once', async () => {
  await mountEditor(emptyProject);
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');

  pressRow('Sums');

  expect(scrolled).toHaveBeenCalledWith({ block: 'start' });
  expect(scrolled.mock.contexts).toEqual([row('Sums')]);
  scrolled.mockRestore();
});

test('the arrow keys move, open and close rows (WAI-ARIA tree pattern)', async () => {
  await mountEditor(emptyProject);
  const sums = row('Sums');
  sums.focus();

  fireEvent.keyDown(sums, { key: 'ArrowRight' });
  expect(row('Sums').getAttribute('aria-expanded')).toBe('true');
  fireEvent.keyDown(row('Sums'), { key: 'ArrowRight' });
  expect(document.activeElement?.querySelector('.rbs-palette-name')?.textContent).toBe('+ 0 0');
  fireEvent.keyDown(document.activeElement ?? sums, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(row('Sums'));
  fireEvent.keyDown(row('Sums'), { key: 'ArrowLeft' });
  expect(row('Sums').getAttribute('aria-expanded')).toBe('false');
});

test('* opens every palette beside the focused one, and all stay open', async () => {
  await mountEditor(emptyProject);
  pressRow('Moves');
  row('Moves').focus();

  fireEvent.keyDown(row('Moves'), { key: '*' });

  expect(row('Sums').getAttribute('aria-expanded')).toBe('true');
  expect(row('Moves').getAttribute('aria-expanded')).toBe('true');
});

test('a typed letter jumps to the next row starting with it, going round to the top', async () => {
  await mountEditor(emptyProject);
  row('Sums').focus();

  fireEvent.keyDown(row('Sums'), { key: 'm' });

  expect(document.activeElement).toBe(row('Moves'));
});

test('which rows are open is remembered as a user setting', async () => {
  const mounted = await mountEditor(emptyProject);

  pressRow('Moves');

  expect(mounted.userSettings.read()['app.paletteTree']).toEqual(['plugin:toy']);
});

test('search finds blocks by label and by full name', async () => {
  await mountEditor(emptyProject);
  const search = screen.getByRole('searchbox', { name: 'Search blocks' });

  fireEvent.change(search, { target: { value: 'rep' } });
  const results = screen.getByRole('tree', { name: 'Search results' });
  // The template built on repeat matches its top block's label too.
  expect(shownBlocks(results)).toEqual(['repeat 4', 'repeat a step: repeat 2, step 0']);

  fireEvent.change(search, { target: { value: 'toy.both' } });
  expect(shownBlocks(screen.getByRole('tree', { name: 'Search results' }))).toEqual(['and no no']);
});

test('search opens the palettes holding a match, even closed ones, and shows only the matches', async () => {
  await mountEditor(emptyProject);
  expect(row('Sums').getAttribute('aria-expanded')).toBe('false');

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'sum' },
  });

  const results = screen.getByRole('tree', { name: 'Search results' });
  const sums = within(results).getByRole('treeitem', { name: 'Sums' });
  expect(sums.getAttribute('aria-expanded')).toBe('true');
  expect(within(results).queryByRole('treeitem', { name: 'Moves' })).toBeNull();
  expect(shownBlocks(results)).toEqual(['sum 0 0']);
});

test('clearing the search brings the tree back as it was, and search stores nothing', async () => {
  const mounted = await mountEditor(emptyProject);
  const before = mounted.userSettings.read();
  const search = screen.getByRole('searchbox', { name: 'Search blocks' });

  fireEvent.change(search, { target: { value: 'word' } });
  fireEvent.click(within(screen.getByRole('tree', { name: 'Search results' })).getByText('Sums'));
  fireEvent.change(search, { target: { value: '' } });

  expect(mounted.userSettings.read()).toBe(before);
  expect(row('Sums').getAttribute('aria-expanded')).toBe('false');
  expect(row('Moves').getAttribute('aria-expanded')).toBe('true');
});

test('typing more words keeps the found rows in place, so they do not appear again', async () => {
  await mountEditor(emptyProject);
  const search = screen.getByRole('searchbox', { name: 'Search blocks' });
  fireEvent.change(search, { target: { value: 'w' } });
  const sums = within(screen.getByRole('tree', { name: 'Search results' })).getByText('Sums');

  fireEvent.change(search, { target: { value: 'wo' } });

  expect(within(screen.getByRole('tree', { name: 'Search results' })).getByText('Sums')).toBe(sums);
});

test('a search that finds nothing says so', async () => {
  await mountEditor(emptyProject);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'zzz' },
  });

  expect(screen.getByText('No blocks match')).toBeTruthy();
});

test('a tap on a palette block adds it with its defaults as one edit step', async () => {
  const mounted = await mountEditor(emptyProject);

  fireEvent.click(row('repeat 4'));

  const project = mounted.source.read();
  const added = Object.values(project.blocks);
  expect(added).toEqual([{ name: 'toy.repeat', slots: { times: 4 } }]);
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('search finds a template by its own words', async () => {
  await mountEditor(emptyProject);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search blocks' }), {
    target: { value: 'a step' },
  });

  const results = screen.getByRole('tree', { name: 'Search results' });
  expect(shownBlocks(results)).toEqual(['repeat a step: repeat 2, step 0']);
});

test('a template sits right after its top block and shows its words over its stack', async () => {
  await mountEditor(emptyProject);

  const names = shownBlocks();
  expect(names.indexOf('repeat a step: repeat 2, step 0')).toBe(names.indexOf('repeat 4') + 1);
  expect(row('repeat a step').querySelector('.rbs-template-name')?.textContent).toBe(
    'repeat a step',
  );
});

test('a tap on a template adds its whole stack as one edit step, and one undo takes it all back', async () => {
  const mounted = await mountEditor(emptyProject);

  fireEvent.click(row('repeat a step'));

  const blocks = Object.values(mounted.source.read().blocks);
  expect(blocks.map((block) => block.name).toSorted()).toEqual(['toy.repeat', 'toy.step']);
  expect(mounted.source.read().stacks).toHaveLength(1);
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('dragging a template out of the palette drops its whole stack there', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(row('repeat a step'), { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  const project = mounted.source.read();
  const top = project.blocks[project.stacks[0]?.top ?? ''];
  expect(top).toMatchObject({ name: 'toy.repeat', slots: { times: 2 } });
  expect(project.blocks[top?.inside?.do ?? '']?.name).toBe('toy.step');
});

test('dragging a block out of the palette onto the workspace adds it there', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 200, y: 150 })]);
});

test('a finger moving up over a palette block scrolls the list: no drag starts and no block is added', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 40, clientY: 300 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 42, clientY: 200 });
  expect(mounted.editor.workspace.getState().drag).toBeUndefined();
  fireEvent.pointerUp(window, { ...pointer, clientX: 42, clientY: 100 });
  fireEvent.click(row('step 0'));

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

// A long press is 500 ms.
const LONG_PRESS_WAIT_MS = 550;

test('a finger held on a palette block picks it up, so moving down then drags it out', async () => {
  vi.useFakeTimers();
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0, isPrimary: true };

  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 0, clientY: 0 });
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_WAIT_MS);
  });
  fireEvent.pointerMove(window, { ...pointer, clientX: 10, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 10, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 10, y: 150 })]);
});

test('while a block is dragged out, a finger moving does not scroll the palette list', async () => {
  await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0, isPrimary: true };
  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 20 });

  const scroll = new Event('touchmove', { cancelable: true });
  window.dispatchEvent(scroll);

  expect(scroll.defaultPrevented).toBe(true);
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 20 });
});

test('a finger held on a palette block and let go without moving adds no block', async () => {
  vi.useFakeTimers();
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0, isPrimary: true };

  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 40, clientY: 100 });
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_WAIT_MS);
  });
  fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 100 });

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('a drag that ends on its own palette block adds no block', async () => {
  const mounted = await mountEditor(emptyProject);
  const block = row('step 0');
  const pointer = { pointerId: 2, pointerType: 'mouse', button: 0 };

  // The palette is left of the workspace, which starts at x = 0 in these tests.
  fireEvent.pointerDown(block, { ...pointer, clientX: -20, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: -10, clientY: 0 });
  fireEvent.pointerUp(window, { ...pointer, clientX: -19, clientY: 0 });
  fireEvent.click(block);

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('a block dragged from its indented tree row lands where its drawing was grabbed', async () => {
  const mounted = await mountEditor(emptyProject);
  const block = row('step 0');
  const frame = block.querySelector<HTMLElement>('.rbs-palette-frame');
  if (frame !== null) frame.getBoundingClientRect = () => DOMRect.fromRect({ x: 32, y: 5 });
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(block, { ...pointer, clientX: 42, clientY: 15 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 190, y: 140 })]);
});

test('Open every palette opens every plugin and palette, and Close every palette closes them, remembered for this user', async () => {
  const mounted = await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'Open every palette' }));
  expect(row('Sums').getAttribute('aria-expanded')).toBe('true');
  expect(shownBlocks()).toEqual(expect.arrayContaining(['repeat 4', 'word']));
  expect(mounted.userSettings.read()['app.paletteTree']).toEqual([
    'plugin:toy',
    'palette:toy.moves',
    'palette:toy.sums',
  ]);

  fireEvent.click(screen.getByRole('button', { name: 'Close every palette' }));
  expect(row('Toys').getAttribute('aria-expanded')).toBe('false');
  expect(within(paletteTree()).getAllByRole('treeitem')).toHaveLength(1);
});

test('a palette row shows its icon on a tile in the palette’s colour', async () => {
  await mountEditor(emptyProject);

  const tile = row('Sums').querySelector('.rbs-palette-tile');
  expect(tile?.getAttribute('style')).toContain('var(--block-toy-sums-fill)');
});
