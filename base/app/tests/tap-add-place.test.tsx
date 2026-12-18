// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { findOpenPlace } from '../src/editor/open-place';
import type { StackLayout } from '../src/editor/layout-types';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

function tapPaletteBlock(name: string): void {
  const tree = screen.getByRole('tree', { name: 'Palettes' });
  fireEvent.click(within(tree).getByRole('treeitem', { name: new RegExp(`^${name}`) }));
}

function stackAt(x: number, y: number, width: number, height: number): StackLayout {
  return { top: 'a', x, y, width, height, boxes: [], pieces: [] };
}

test('two blocks added with a tap land one below the other, not on top of each other', async () => {
  const mounted = await mountEditor(makeToyProject({}, []));

  tapPaletteBlock('repeat 4');
  tapPaletteBlock('repeat 4');

  const [first, second] = mounted.editor.layoutsFor(mounted.source.read());
  if (first === undefined || second === undefined) throw new Error('Two stacks were not added');
  expect(second.x).toBe(first.x);
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
});

test('an open place moves down past every stack in its way', () => {
  const stacks = [stackAt(0, 0, 100, 50), stackAt(0, 60, 100, 50)];

  expect(findOpenPlace(stacks, { x: 10, y: 10 }, { width: 50, height: 20 })).toEqual({
    x: 10,
    y: 126,
  });
});

test('a place with nothing in its way is kept', () => {
  const stacks = [stackAt(200, 0, 100, 50)];

  expect(findOpenPlace(stacks, { x: 10, y: 10 }, { width: 50, height: 20 })).toEqual({
    x: 10,
    y: 10,
  });
});
