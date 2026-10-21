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
    .map((button) => button.getAttribute('aria-label') ?? '');
}

test('the palette bar groups palettes under their plugin and shows the first palette', async () => {
  await mountEditor(emptyProject);

  const group = screen.getByRole('region', { name: 'Toys' });

  expect(within(group).getByRole('button', { name: 'Moves', pressed: true })).toBeTruthy();
  expect(paletteBlocks()).toContain('repeat');
});

test('choosing a palette shows its blocks', async () => {
  await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'Sums' }));

  expect(paletteBlocks()).toEqual(['+', 'word', 'and', 'sum']);
});

test('search finds blocks by label and by full name', async () => {
  await mountEditor(emptyProject);
  const search = screen.getByRole('searchbox', { name: 'Search blocks' });

  fireEvent.change(search, { target: { value: 'rep' } });
  expect(paletteBlocks()).toEqual(['repeat']);

  fireEvent.change(search, { target: { value: 'toy.both' } });
  expect(paletteBlocks()).toEqual(['and']);
});

test('a tap or Enter on a palette block adds it with its defaults as one edit step', async () => {
  const mounted = await mountEditor(emptyProject);

  fireEvent.click(screen.getByRole('button', { name: 'repeat' }));

  const project = mounted.source.read();
  const added = Object.values(project.blocks);
  expect(added).toEqual([{ name: 'toy.repeat', slots: { times: 4 } }]);
  mounted.source.undo();
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(0);
});

test('dragging a block out of the palette onto the workspace adds it there', async () => {
  const mounted = await mountEditor(emptyProject);
  const pointer = { pointerId: 2, pointerType: 'touch', button: 0 };

  fireEvent.pointerDown(screen.getByRole('button', { name: 'step' }), {
    ...pointer,
    clientX: 0,
    clientY: 0,
  });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 150 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 150 });

  expect(mounted.source.read().stacks).toEqual([expect.objectContaining({ x: 200, y: 150 })]);
});
