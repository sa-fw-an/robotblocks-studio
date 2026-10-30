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

// v3 queues these actions on the note's own turtle, so they run inside the thread, not as new threads.
function startTimesOf(world: ReturnType<typeof makeFakeWorld>, top: string): number[] {
  expect(world.started).toEqual([]);
  return world.ran.filter((ran) => ran.top === top).map((ran) => ran.runTime);
}

function playQuarters(world: ReturnType<typeof makeFakeWorld>, count: number) {
  for (let played = 0; played < count; played++) runBlock(note, world, { value: '1/4' });
}

test('on strong beat starts the action when a note starts on that beat of the bar, as in v3', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(setMeter, world, { beats: 3, value: '1/4' });
  runBlock(onStrongBeat, world, { beat: 2, action: 'Boom' });

  playQuarters(world, 6);

  expect(startTimesOf(world, 'strong')).toEqual([BEAT_SECONDS, 4 * BEAT_SECONDS]);
});

test('a long note over a strong beat starts nothing, as v3 checks only where notes start', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 2, action: 'Boom' });

  runBlock(note, world, { value: '1/2' });

  expect(startTimesOf(world, 'strong')).toEqual([]);
});

test('on weak beat starts the action at every note start after beat 1 but not on a strong beat', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onStrongBeat, world, { beat: 3, action: 'Boom' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  playQuarters(world, 4);

  expect(startTimesOf(world, 'strong')).toEqual([2 * BEAT_SECONDS]);
  expect(startTimesOf(world, 'weak')).toEqual([BEAT_SECONDS, 3 * BEAT_SECONDS]);
});

test('a note starting halfway through beat 1 is a weak beat, as v3 counts beats in fractions', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  runBlock(note, world, { value: '1/8' });
  runBlock(note, world, { value: '1/8' });

  expect(startTimesOf(world, 'weak')).toEqual([BEAT_SECONDS / 2]);
});

test('set meter 4/4 makes beats 1 and 3 strong until on strong beat runs, as in v3', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(setMeter, world, { beats: 4, value: '1/4' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  playQuarters(world, 4);

  expect(startTimesOf(world, 'weak')).toEqual([BEAT_SECONDS, 3 * BEAT_SECONDS]);
});

test('a strong beat past the end of the bar starts every so many beats, as v3 factor beats do', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(setMeter, world, { beats: 2, value: '1/4' });
  runBlock(onStrongBeat, world, { beat: 3, action: 'Boom' });

  playQuarters(world, 6);

  expect(startTimesOf(world, 'strong')).toEqual([(2 * 2) / 3, (5 * 2) / 3]);
});

test('strong and weak beats count after the pickup, and the pickup has neither', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(pickup, world, { length: makeFraction(1, 4) });
  runBlock(onStrongBeat, world, { beat: 1, action: 'Boom' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  playQuarters(world, 3);

  expect(startTimesOf(world, 'strong')).toEqual([BEAT_SECONDS]);
  expect(startTimesOf(world, 'weak')).toEqual([2 * BEAT_SECONDS]);
});

test('a second on weak beat replaces the first, as v3 keeps one weak beat action', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onWeakBeat, world, { action: 'Boom' });
  runBlock(onWeakBeat, world, { action: 'Tick' });

  playQuarters(world, 2);

  expect(startTimesOf(world, 'strong')).toEqual([]);
  expect(startTimesOf(world, 'weak')).toEqual([BEAT_SECONDS]);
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
