import { defineBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findToolOfStack } from '../src/tools/tool-blocks';
import { firstPlace, keepInside, readToolMemory, withToolMemory } from '../src/tools/tool-place';
import { makeToolStore } from '../src/tools/tool-store';
import { makeProgram, startSea } from './test-base';

function openTools(store: ReturnType<typeof makeToolStore>): string[] {
  return store.read().map((open) => open.tool);
}

test('opening a tool again brings its window to the front', () => {
  const store = makeToolStore();
  store.open('sea.net');
  store.open('sea.crab');

  store.open('sea.net', { openedFrom: 'b2' });

  expect(openTools(store)).toEqual(['sea.crab', 'sea.net']);
  expect(store.read().at(-1)?.openedFrom).toBe('b2');
});

test('a window with no unsaved work closes at once', () => {
  const store = makeToolStore();
  store.open('sea.net');

  store.askToClose('sea.net');

  expect(openTools(store)).toEqual([]);
});

test('a minimized window stays open, and restoring it brings it to the front', () => {
  const store = makeToolStore();
  store.open('sea.net');
  store.open('sea.crab');

  store.minimize('sea.net');
  expect(store.read().map((open) => [open.tool, open.isMinimized])).toEqual([
    ['sea.net', true],
    ['sea.crab', false],
  ]);
  store.restore('sea.net');

  expect(openTools(store)).toEqual(['sea.crab', 'sea.net']);
  expect(store.read().at(-1)?.isMinimized).toBe(false);
});

test('opening a minimized tool again brings it back from the tray', () => {
  const store = makeToolStore();
  store.open('sea.net');
  store.minimize('sea.net');

  store.open('sea.net');

  expect(store.read()[0]?.isMinimized).toBe(false);
});

test('closeAllBut keeps only the windows of tools that are still on', () => {
  const store = makeToolStore();
  store.open('sea.net');
  store.open('lake.boat');

  store.closeAllBut(new Set(['sea.net']));

  expect(openTools(store)).toEqual(['sea.net']);
});

test('a window keeps at least its minimum size, and stays inside the area', () => {
  const place = keepInside(
    { x: 900, y: -20, width: 50, height: 2000 },
    { width: 1000, height: 600 },
    { width: 200, height: 120 },
  );

  expect(place).toEqual({ x: 800, y: 0, width: 200, height: 600 });
});

test('a window whose smallest size is more than the area is as big as the area', () => {
  const place = keepInside(
    { x: 16, y: 16, width: 420, height: 522 },
    { width: 400, height: 492 },
    { width: 420, height: 522 },
  );

  expect(place).toEqual({ x: 0, y: 0, width: 400, height: 492 });
});

test('new windows open stepped down from the corner, at least their minimum width, as tall as they need', () => {
  expect(firstPlace(0, { width: 200, height: 100 })).toEqual({ x: 16, y: 16, width: 420 });
  expect(firstPlace(1, { width: 500, height: 400 })).toEqual({ x: 48, y: 48, width: 500 });
});

test('broken stored memory is left out, so the tool opens as its definition says', () => {
  const stored = { 'sea.net': { isDocked: 'yes', place: { x: 'left' } } };

  expect(readToolMemory(stored, 'sea.net')).toEqual({});
  expect(readToolMemory('nonsense', 'sea.net')).toEqual({});
});

test("changing one tool's memory keeps every other tool's", () => {
  const stored = withToolMemory(undefined, 'sea.net', { isDocked: true });

  const both = withToolMemory(stored, 'sea.crab', {
    isDocked: false,
    place: { x: 1, y: 2, width: 300, height: 200 },
  });

  expect(readToolMemory(both, 'sea.net')).toEqual({ isDocked: true });
  expect(readToolMemory(both, 'sea.crab').place).toEqual({ x: 1, y: 2, width: 300, height: 200 });
});

test("a tool block's stack names the tool its click opens; other stacks name none", async () => {
  const toolBlock = defineBlock({
    name: 'net-maker',
    palette: 'waves',
    shape: 'start',
    trigger: 'tool',
    tool: 'net',
  });
  const program = makeProgram(await startSea());
  const project = {
    ...program.read(),
    blocks: { t1: { name: 'sea.net-maker' }, s1: { name: 'sea.start' } },
  };
  const findBlock = (name: string) => (name === 'sea.net-maker' ? toolBlock : undefined);

  expect(findToolOfStack(project, findBlock, 't1')).toBe('sea.net');
  expect(findToolOfStack(project, findBlock, 's1')).toBeUndefined();
});
