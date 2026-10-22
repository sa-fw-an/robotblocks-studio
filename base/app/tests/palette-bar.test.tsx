// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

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
  expect(shownBlocks(results)).toEqual(['repeat 4']);

  fireEvent.change(search, { target: { value: 'toy.both' } });
  expect(shownBlocks(screen.getByRole('tree', { name: 'Search results' }))).toEqual(['and no no']);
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

test('dragging a block out of the palette onto the workspace adds it there', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(row('step 0'), { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 200, y: 150 })]);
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
