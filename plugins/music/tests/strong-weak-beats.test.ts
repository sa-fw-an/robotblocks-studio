import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import note from '../blocks/note';
import onStrongBeat from '../blocks/on-strong-beat';
import onWeakBeat from '../blocks/on-weak-beat';
import pickup from '../blocks/pickup';
import setMeter from '../blocks/set-meter';
import { makeFakeWorld, runBlock } from './fake-world';

const ACTIONS = {
  'logic.action': [
    { id: 'strong', slots: { name: 'Boom' } },
    { id: 'weak', slots: { name: 'Tick' } },
  ],
};
// At 90 quarter notes a minute, one 1/4 beat lasts 2/3 of a second.
const BEAT_SECONDS = 2 / 3;

function startTimesOf(world: ReturnType<typeof makeFakeWorld>, top: string): number[] {
  return world.started.filter((started) => started.top === top).map((started) => started.runTime);
}

test('on strong beat starts the action on that beat of every bar', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(setMeter, world, { beats: 3, value: '1/4' });
  runBlock(onStrongBeat, world, { beat: 2, action: 'Boom' });

  runBlock(note, world, { value: '3/2' });

  expect(startTimesOf(world, 'strong')).toEqual([BEAT_SECONDS, (4 * 2) / 3]);
});

test('on weak beat starts the action on every beat but beat 1 and the strong beats', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 3, action: 'Boom' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  runBlock(note, world, { value: '1' });

  expect(startTimesOf(world, 'strong')).toEqual([(2 * 2) / 3]);
  expect(startTimesOf(world, 'weak')).toEqual([BEAT_SECONDS, (3 * 2) / 3]);
});

test('strong and weak beats count after the pickup, and the pickup has neither', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(pickup, world, { length: makeFraction(1, 4) });
  runBlock(onStrongBeat, world, { beat: 1, action: 'Boom' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  runBlock(note, world, { value: '1/2' });

  expect(startTimesOf(world, 'strong')).toEqual([BEAT_SECONDS]);
  expect(startTimesOf(world, 'weak')).toEqual([]);
});

test('setting the same strong beat twice starts the action once', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 1, action: 'Boom' });
  runBlock(onStrongBeat, world, { beat: 1, action: 'Boom' });

  runBlock(note, world, { value: '1/4' });

  expect(startTimesOf(world, 'strong')).toEqual([0]);
});

test('a strong or weak beat hook naming an action that does not exist stops the thread', () => {
  const world = makeFakeWorld();

  expect(() => runBlock(onStrongBeat, world, { beat: 1, action: 'nothing' })).toThrow('noAction');
  expect(() => runBlock(onWeakBeat, world, { action: 'nothing' })).toThrow('noAction');
});
