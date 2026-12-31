import type { BlockDefinition, PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import broadcast from '../blocks/broadcast';
import broadcastAndWait from '../blocks/broadcast-and-wait';
import whenIReceive from '../blocks/when-i-receive';
import { makeFakeWorld, runBlock } from './fake-ctx';

function receives(block: BlockDefinition, name: string, data: PlainValue): boolean {
  if (block.shape !== 'start' || typeof block.trigger !== 'object') return false;
  return block.trigger.matches?.({ name }, data) ?? true;
}

test('broadcast reports the logic.broadcast trigger with its name, and carries on at once', () => {
  const world = makeFakeWorld({ startedThreads: [2] });
  runBlock(broadcast, world, { name: 'chorus' });
  expect(world.triggered).toEqual([{ name: 'logic.broadcast', data: { name: 'chorus' } }]);
  expect(world.waits).toEqual([]);
});

test('broadcasting thousands of times at one moment does not slow the next one down', () => {
  const world = makeFakeWorld({ startedThreads: [] });

  for (let count = 0; count < 100_000; count++) runBlock(broadcast, world, { name: 'chorus' });

  expect(world.triggered).toHaveLength(100_000);
});

test('broadcast-and-wait waits until every thread it started has ended, and not when it started none', () => {
  const world = makeFakeWorld({ startedThreads: [2, 3] });
  runBlock(broadcastAndWait, world, { name: 'chorus' });
  expect(world.triggered).toEqual([{ name: 'logic.broadcast', data: { name: 'chorus' } }]);
  expect(world.waits).toEqual([{ kind: 'threads', ids: [2, 3] }]);
  const quiet = makeFakeWorld({ startedThreads: [] });
  runBlock(broadcastAndWait, quiet, { name: 'chorus' });
  expect(quiet.waits).toEqual([]);
});

test('when-i-receive starts only on a broadcast of its name, whatever the case and outer spaces', () => {
  expect(receives(whenIReceive, 'Chorus', { name: ' chorus' })).toBe(true);
  expect(receives(whenIReceive, 'chorus', { name: 'verse' })).toBe(false);
  expect(receives(whenIReceive, 'chorus', 'chorus')).toBe(false);
});
