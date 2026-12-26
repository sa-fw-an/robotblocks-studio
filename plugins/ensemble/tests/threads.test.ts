import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import newThread from '../blocks/new-thread';
import startThread from '../blocks/start-thread';
import stopThread from '../blocks/stop-thread';
import sync from '../blocks/sync';
import { makeFakeWorld, runBlock } from './fake-ctx';

function runningThread(id: number, stack: string, time: number) {
  return { id, name: '', stack, home: stack, time, fields: {} };
}

test('new turtle adds a start block with that name in one edit step, and starts it', () => {
  const world = makeFakeWorld(['Yertle']);

  runBlock(newThread, world, { name: 'Gamera' });

  expect(world.applied).toHaveLength(1);
  expect(world.applied[0]?.changes).toEqual([
    { kind: 'addBlock', id: 'thread1', block: { name: 'logic.start', slots: { name: 'Gamera' } } },
    { kind: 'addStack', index: 1, stack: { top: 'thread1', x: 400, y: 20 } },
  ]);
  expect(world.started).toEqual(['thread1']);
});

test('new turtle with a name that is taken broadcasts the name instead', () => {
  const world = makeFakeWorld(['Yertle']);

  runBlock(newThread, world, { name: 'Yertle' });

  expect(world.applied).toEqual([]);
  expect(world.triggered).toEqual([{ name: 'logic.broadcast', data: { name: 'Yertle' } }]);
});

test('start turtle starts the named turtle when it is not running', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);

  runBlock(startThread, world, { name: 'Myrtle' });

  expect(world.started).toEqual(['s2']);
});

test('start turtle fails kindly when that turtle is already running', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.threads = [runningThread(2, 's2', 0)];

  expect(() => runBlock(startThread, world, { name: 'Myrtle' })).toThrow(
    new FakeFailure('threadRunning', { name: 'Myrtle' }),
  );
});

test("stop turtle stops each running thread of the named turtle's stack", () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.threads = [runningThread(1, 's1', 0), runningThread(2, 's2', 0), runningThread(3, 's2', 0)];

  runBlock(stopThread, world, { name: 'Myrtle' });

  expect(world.stopped).toEqual([2, 3]);
});

test("stop turtle also stops threads that run as that turtle, like a click's", () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  const clickThread = { ...runningThread(4, 'c1', 0), home: 's2' };
  world.threads = [runningThread(1, 's1', 0), clickThread];

  runBlock(stopThread, world, { name: 'Myrtle' });

  expect(world.stopped).toEqual([4]);
});

test("turtle sync waits until this thread reaches the named turtle's time", () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.threads = [runningThread(2, 's2', 1.5)];

  runBlock(sync, world, { name: 'Myrtle' });

  expect(world.now).toBe(1.5);
});

test('turtle sync leaves a thread that is ahead to carry on', () => {
  const world = makeFakeWorld(['Yertle', 'Myrtle']);
  world.now = 3;
  world.threads = [runningThread(2, 's2', 1.5)];

  runBlock(sync, world, { name: 'Myrtle' });

  expect(world.waits).toEqual([]);
});
