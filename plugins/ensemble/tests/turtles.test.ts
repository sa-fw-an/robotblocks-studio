import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import asThread from '../blocks/as-thread';
import nameBlock from '../blocks/name';
import setThreadColor from '../blocks/set-thread-color';
import setThreadXy from '../blocks/set-thread-xy';
import threadColor from '../blocks/thread-color';
import threadHeading from '../blocks/thread-heading';
import threadHeap from '../blocks/thread-heap';
import threadX from '../blocks/thread-x';
import threadY from '../blocks/thread-y';
import { makeFakeWorld, runBlock } from './fake-ctx';

function worldWithMyrtle() {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.turtles.s2 = { x: 30, y: -40, heading: 90, hue: 70 };
  return world;
}

test("turtle x, y, heading and colour read the named turtle's", () => {
  const world = worldWithMyrtle();

  const values = [threadX, threadY, threadHeading, threadColor].map((block) =>
    runBlock(block, world, { name: 'Myrtle' }),
  );

  expect(values).toEqual([30, -40, 90, 70]);
});

test('a name no turtle has fails kindly with "Cannot find turtle"', () => {
  const world = worldWithMyrtle();

  expect(() => runBlock(threadX, world, { name: 'Gamera' })).toThrow(
    new FakeFailure('noThread', { name: 'Gamera' }),
  );
});

test('with the turtle plugin off, a turtle block fails kindly', () => {
  const world = worldWithMyrtle();
  world.isTurtleOn = false;

  expect(() => runBlock(threadX, world, { name: 'Myrtle' })).toThrow(
    new FakeFailure('needsPlugin', { plugin: 'turtle' }),
  );
});

test('set turtle xy moves the named turtle, through the turtle service', () => {
  const world = worldWithMyrtle();

  runBlock(setThreadXy, world, { name: 'Myrtle', x: 5, y: 6 });

  expect(world.moves).toEqual([{ stack: 's2', x: 5, y: 6 }]);
});

test("set turtle colour changes this turtle's shell", () => {
  const world = worldWithMyrtle();

  runBlock(setThreadColor, world, { color: 40 });

  expect(world.shellHues).toEqual([40]);
});

test('set turtle runs its blocks as the named turtle, then gives this turtle back', () => {
  const world = worldWithMyrtle();
  let nameInside: unknown;
  world.insideMouth = () => {
    nameInside = runBlock(nameBlock, world);
  };

  runBlock(asThread, world, { name: 'Myrtle' });

  expect(nameInside).toBe('Myrtle');
  expect(world.drivenStack).toBe('s1');
});

test("turtle index heap reads the named turtle's heap through the data service", () => {
  const world = worldWithMyrtle();

  expect(runBlock(threadHeap, world, { name: 'Myrtle', index: 2 })).toBe('s2:2');
});

test('with the data plugin off, turtle index heap fails kindly', () => {
  const world = worldWithMyrtle();
  world.isDataOn = false;

  expect(() => runBlock(threadHeap, world, { name: 'Myrtle', index: 1 })).toThrow(
    new FakeFailure('needsPlugin', { plugin: 'data' }),
  );
});
