import { expect, test } from 'vitest';
import { findNearestTarget } from '../src/editor/spot-targets';
import type { Spot } from '../src/index';
import type { MovingBlocks } from '../src/editor/moving-blocks';
import { findSpots } from '../src/editor/spots';
import { makeToyProject, startToys } from './editor-test-base';

const HERE = { x: 500, y: 500 };

// start → [step a1, step a2]; a loose stack: repeat r1 { say s1 } then step b1; a loose stop e1.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 10 }, next: 'a2' },
    a2: { name: 'toy.step', slots: { far: 20 } },
    r1: { name: 'toy.repeat', slots: { times: 4 }, inside: { do: 's1' }, next: 'b1' },
    s1: { name: 'toy.say', slots: { words: 'hi' } },
    b1: { name: 'toy.step', slots: { far: 5 } },
    e1: { name: 'toy.stop' },
    p1: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    w1: { name: 'toy.word' },
    y1: { name: 'toy.both', slots: { left: false, right: false } },
    ie: { name: 'toy.if-else', slots: { test: false } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'r1', x: 300, y: 0 },
    { top: 'e1', x: 0, y: 300 },
    { top: 'p1', x: 300, y: 300 },
    { top: 'w1', x: 300, y: 400 },
    { top: 'y1', x: 300, y: 500 },
    { top: 'ie', x: 600, y: 0 },
  ],
);

function spotsFor(registry: Parameters<typeof findSpots>[1], block: string): Spot[] {
  return findSpots(project, registry, { kind: 'existing', block, justThis: false }, HERE);
}

test('a command snaps under a block, into a mouth, and above a loose stack', async () => {
  const { registry } = await startToys();

  const spots = spotsFor(registry, 'b1');

  expect(spots).toContainEqual({ kind: 'next', block: 'a1' });
  expect(spots).toContainEqual({ kind: 'mouth', block: 'go', mouth: 'do' });
  expect(spots).toContainEqual({ kind: 'mouth', block: 'ie', mouth: 'else' });
  expect(spots).toContainEqual({ kind: 'aboveStack', top: 'ie' });
  expect(spots.at(-1)).toEqual({ kind: 'newStack', x: 500, y: 500 });
});

test('nothing snaps above a Start, below an End, or into a Value', async () => {
  const { registry } = await startToys();

  const spots = spotsFor(registry, 'b1');

  expect(spots).not.toContainEqual({ kind: 'aboveStack', top: 'go' });
  expect(spots).not.toContainEqual({ kind: 'next', block: 'e1' });
  expect(spots).not.toContainEqual({ kind: 'aboveStack', top: 'p1' });
});

test('a stack ending in an End never goes in the middle of a stack', async () => {
  const { registry } = await startToys();

  const spots = spotsFor(registry, 'e1');

  expect(spots).not.toContainEqual({ kind: 'next', block: 'a1' });
  expect(spots).not.toContainEqual({ kind: 'mouth', block: 'go', mouth: 'do' });
  expect(spots).not.toContainEqual({ kind: 'aboveStack', top: 'ie' });
  expect(spots).toContainEqual({ kind: 'next', block: 'a2' });
  expect(spots).toContainEqual({ kind: 'mouth', block: 'ie', mouth: 'then' });
});

test('a Start goes only on its own or above a loose stack, never inside anything', async () => {
  const { registry } = await startToys();
  const moving: MovingBlocks = {
    kind: 'new',
    top: 'n1',
    blocks: { n1: { name: 'toy.start' } },
  };

  const spots = findSpots(project, registry, moving, HERE);

  expect(spots).toEqual([
    { kind: 'aboveStack', top: 'r1' },
    { kind: 'aboveStack', top: 'ie' },
    { kind: 'aboveStack', top: 'e1' },
    { kind: 'newStack', x: 500, y: 500 },
  ]);
});

test('a holder is never a spot for itself: it cannot go into its own mouth', async () => {
  const { registry } = await startToys();

  const spots = spotsFor(registry, 'r1');

  expect(spots).not.toContainEqual({ kind: 'mouth', block: 'r1', mouth: 'do' });
  expect(spots).not.toContainEqual({ kind: 'next', block: 's1' });
});

test("a value block that doesn't fit a slot won't snap", async () => {
  const { registry } = await startToys();

  const yesNoSpots = spotsFor(registry, 'y1');
  const numberSpots = spotsFor(registry, 'p1');

  expect(yesNoSpots).not.toContainEqual({ kind: 'slot', block: 'a1', slot: 'far' });
  expect(yesNoSpots).toContainEqual({ kind: 'slot', block: 'ie', slot: 'test' });
  expect(numberSpots).not.toContainEqual({ kind: 'slot', block: 'ie', slot: 'test' });
  expect(numberSpots).toContainEqual({ kind: 'slot', block: 'a1', slot: 'far' });
});

test('friendly conversion: a number fits a text slot, and text fits a number slot', async () => {
  const { registry } = await startToys();

  expect(spotsFor(registry, 'p1')).toContainEqual({ kind: 'slot', block: 's1', slot: 'words' });
  expect(spotsFor(registry, 'w1')).toContainEqual({ kind: 'slot', block: 'a1', slot: 'far' });
});

test('every item of a slot that grows is its own spot', async () => {
  const { registry } = await startToys();
  const withSum = makeToyProject(
    {
      sm: { name: 'toy.sum', slots: { items: [1, 2] } },
      p1: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    },
    [
      { top: 'sm', x: 0, y: 0 },
      { top: 'p1', x: 0, y: 100 },
    ],
  );

  const spots = findSpots(
    withSum,
    registry,
    { kind: 'existing', block: 'p1', justThis: false },
    HERE,
  );

  expect(spots).toContainEqual({ kind: 'slot', block: 'sm', slot: 'items', index: 0 });
  expect(spots).toContainEqual({ kind: 'slot', block: 'sm', slot: 'items', index: 1 });
});

test('spots come in reading order: top-left stack first, then down each stack', async () => {
  const { registry } = await startToys();

  const spots = spotsFor(registry, 's1').slice(0, 4);

  expect(spots).toEqual([
    { kind: 'mouth', block: 'go', mouth: 'do' },
    { kind: 'next', block: 'a1' },
    { kind: 'next', block: 'a2' },
    { kind: 'aboveStack', top: 'r1' },
  ]);
});

test('on a tie, a slot wins over a stack spot', () => {
  const stackSpot = {
    spot: { kind: 'next', block: 'a' } as const,
    point: { x: 10, y: 0 },
    offset: { x: 0, y: 0 },
  };
  const slotSpot = {
    spot: { kind: 'slot', block: 'b', slot: 'far' } as const,
    point: { x: -10, y: 0 },
    offset: { x: 0, y: 0 },
  };

  expect(findNearestTarget([stackSpot, slotSpot], { x: 0, y: 0 }, 30)).toBe(slotSpot);
  expect(findNearestTarget([slotSpot, stackSpot], { x: 0, y: 0 }, 30)).toBe(slotSpot);
});

test('nothing plugs into a plain value block: it is only its value', async () => {
  const { registry } = await startToys();
  const withNumber = makeToyProject(
    {
      n1: { name: 'toy.number', slots: { value: 3 } },
      p1: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    },
    [
      { top: 'n1', x: 0, y: 0 },
      { top: 'p1', x: 300, y: 0 },
    ],
  );
  const moving: MovingBlocks = { kind: 'existing', block: 'p1', justThis: false };

  const spots = findSpots(withNumber, registry, moving, HERE);

  expect(spots).not.toContainEqual({ kind: 'slot', block: 'n1', slot: 'value' });
});

test('nothing plugs into a Start: its slots are read before anything runs', async () => {
  const { registry } = await startToys();
  const withStarts = makeToyProject(
    {
      go: { name: 'toy.start', slots: { name: 'one' } },
      ac: { name: 'toy.action', slots: { name: 'jump' } },
      w1: { name: 'toy.word' },
    },
    [
      { top: 'go', x: 0, y: 0 },
      { top: 'ac', x: 300, y: 0 },
      { top: 'w1', x: 600, y: 0 },
    ],
  );

  const spots = findSpots(
    withStarts,
    registry,
    { kind: 'existing', block: 'w1', justThis: false },
    HERE,
  );

  expect(spots).toEqual([{ kind: 'newStack', ...HERE }]);
});

test('an empty slot still takes a value block', async () => {
  const { registry } = await startToys();
  const withEmptySlot = makeToyProject(
    {
      r1: { name: 'toy.repeat', slots: { times: null } },
      p1: { name: 'toy.plus', slots: { left: 1, right: 2 } },
    },
    [
      { top: 'r1', x: 0, y: 0 },
      { top: 'p1', x: 300, y: 0 },
    ],
  );
  const moving: MovingBlocks = { kind: 'existing', block: 'p1', justThis: false };

  const spots = findSpots(withEmptySlot, registry, moving, HERE);

  expect(spots).toContainEqual({ kind: 'slot', block: 'r1', slot: 'times' });
});

test('a command goes into the mouth of a Value in a slot, but never above or below the Value', async () => {
  const { registry } = await startToys();
  const counting = makeToyProject(
    {
      sa: { name: 'toy.say', slots: { words: { block: 'co' } } },
      co: { name: 'toy.count-inside', inside: { do: 'st' } },
      st: { name: 'toy.step', slots: { far: 1 } },
      b1: { name: 'toy.step', slots: { far: 2 } },
    },
    [
      { top: 'sa', x: 0, y: 0 },
      { top: 'b1', x: 300, y: 0 },
    ],
  );

  const spots = findSpots(
    counting,
    registry,
    { kind: 'existing', block: 'b1', justThis: false },
    HERE,
  );

  expect(spots).toContainEqual({ kind: 'mouth', block: 'co', mouth: 'do' });
  expect(spots).toContainEqual({ kind: 'next', block: 'st' });
  expect(spots).not.toContainEqual({ kind: 'next', block: 'co' });
  expect(spots).not.toContainEqual({ kind: 'aboveStack', top: 'co' });
});

test('a command goes into the mouth of a Value that lies on its own', async () => {
  const { registry } = await startToys();
  const loose = makeToyProject(
    { co: { name: 'toy.count-inside' }, b1: { name: 'toy.step', slots: { far: 2 } } },
    [
      { top: 'co', x: 0, y: 0 },
      { top: 'b1', x: 300, y: 0 },
    ],
  );

  const spots = findSpots(
    loose,
    registry,
    { kind: 'existing', block: 'b1', justThis: false },
    HERE,
  );

  expect(spots).toEqual([
    { kind: 'mouth', block: 'co', mouth: 'do' },
    { kind: 'newStack', x: 500, y: 500 },
  ]);
});
