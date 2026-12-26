import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import nameBlock from '../blocks/name';
import nthThread from '../blocks/nth-thread';
import setName from '../blocks/set-name';
import threadCount from '../blocks/thread-count';
import threadExists from '../blocks/thread-exists';
import { makeFakeWorld, runBlock } from './fake-ctx';

test("turtle name gives this turtle's start block name", () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);

  expect(runBlock(nameBlock, world)).toBe('Yertle');
});

test("a thread that isn't a start stack's, like a broadcast's, gives its own thread name", () => {
  const world = makeFakeWorld([]);

  expect(runBlock(nameBlock, world)).toBe('me');
});

test('with the turtle plugin off, turtle name in an action listen runs gives the listening turtle', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.isTurtleOn = false;
  world.ctx = { ...world.ctx, thread: { id: 2, name: 'action', stack: 'a1', home: 's2' } };

  expect(runBlock(nameBlock, world)).toBe('Myrtle');
});

test('set name renames this turtle for the rest of the run', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);

  runBlock(setName, world, { name: 'Speedy' });

  expect(runBlock(nameBlock, world)).toBe('Speedy');
  expect(runBlock(threadExists, world, { name: 'Yertle' })).toBe(false);
});

test('set name says so in a message, so the ensemble service names the turtle outside a block too', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);

  runBlock(setName, world, { name: 'Speedy' });

  expect(world.sent).toEqual([{ name: 'ensemble.renamed', data: { stack: 's1', name: 'Speedy' } }]);
});

test('turtle count counts one turtle for each start block', () => {
  expect(runBlock(threadCount, makeFakeWorld(['a', 'b', 'c']))).toBe(3);
});

test('nth turtle name counts start blocks from 1', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);

  expect(runBlock(nthThread, world, { number: 2 })).toBe('Myrtle');
});

test('nth turtle name fails kindly past the last turtle', () => {
  const world = makeFakeWorld(['Yertle']);

  expect(() => runBlock(nthThread, world, { number: 2 })).toThrow(
    new FakeFailure('noThreadNumber', { number: 2 }),
  );
});

test('Two start blocks with the same name: Ensemble names get "2", "3" added', () => {
  const world = makeFakeWorld(['Yertle', 'Yertle', 'Yertle']);

  const names = [1, 2, 3].map((number) => runBlock(nthThread, world, { number }));

  expect(names).toEqual(['Yertle', 'Yertle 2', 'Yertle 3']);
});

test('found turtle is yes only for a name a turtle has', () => {
  const world = makeFakeWorld(['Yertle']);

  expect(runBlock(threadExists, world, { name: 'Yertle' })).toBe(true);
  expect(runBlock(threadExists, world, { name: 'Gamera' })).toBe(false);
});
