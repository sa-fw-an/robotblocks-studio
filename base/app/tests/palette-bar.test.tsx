// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const emptyProject = makeToyProject({}, []);

function paletteBlocks(): string[] {
  const list = within(screen.getByRole('navigation', { name: 'Palettes' })).getByRole('list');
  return within(list)
    .getAllByRole('button')
    .map((button) => button.querySelector('.rbs-palette-name')?.textContent ?? '');
}

test('the palette bar groups palettes under their plugin and shows the first palette', async () => {
  await mountEditor(emptyProject);

  const group = screen.getByRole('region', { name: 'Toys' });

  expect(within(group).getByRole('button', { name: 'Moves', pressed: true })).toBeTruthy();
  expect(paletteBlocks()).toContain('repeat 4');
});

test('choosing a palette shows its blocks', async () => {
  await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'Sums' }));

  expect(paletteBlocks()).toEqual(['+ 0 0', 'word', 'and no no', 'sum 0 0']);
});

test('search finds blocks by label and by full name', async () => {
  await mountEditor(emptyProject);
  const search = screen.getByRole('searchbox', { name: 'Search blocks' });

  fireEvent.change(search, { target: { value: 'rep' } });
  expect(paletteBlocks()).toEqual(['repeat 4']);

  fireEvent.change(search, { target: { value: 'toy.both' } });
  expect(paletteBlocks()).toEqual(['and no no']);
});

test('a tap on a palette block adds it with its defaults as one edit step', async () => {
  const mounted = await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'repeat 4' }));

  const project = mounted.source.read();
  const added = Object.values(project.blocks);
  expect(added).toEqual([{ name: 'toy.repeat', slots: { times: 4 } }]);
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('dragging a block out of the palette onto the workspace adds it there', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(screen.getByRole('button', { name: 'step 0' }), {
    ...pointer,
    clientX: 0,
    clientY: 0,
  });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 200, y: 150 })]);
});

test('a drag that ends on its own palette block adds no block', async () => {
  const mounted = await mountEditor(emptyProject);
  const button = screen.getByRole('button', { name: 'step 0' });
  const pointer = { pointerId: 2, pointerType: 'mouse', button: 0 };

  // The palette is left of the workspace, which starts at x = 0 in these tests.
  fireEvent.pointerDown(button, { ...pointer, clientX: -20, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: -10, clientY: 0 });
  fireEvent.pointerUp(window, { ...pointer, clientX: -19, clientY: 0 });
  fireEvent.click(button);

  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});
