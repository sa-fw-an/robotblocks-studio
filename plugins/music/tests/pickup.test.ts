import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import barCount from '../blocks/bar-count';
import beatCount from '../blocks/beat-count';
import note from '../blocks/note';
import onEveryBeat from '../blocks/on-every-beat';
import pickup from '../blocks/pickup';
import setMeter from '../blocks/set-meter';
import { makeFakeWorld, runBlock } from './fake-world';

const ACTIONS = { 'logic.action': [{ id: 'act1', slots: { name: 'Clap' } }] };
const QUARTER = makeFraction(1, 4);

// Plays `count` 1/4 notes and gives back what a counting block said before each one.
function countEachQuarter(
  world: ReturnType<typeof makeFakeWorld>,
  count: number,
  counter = beatCount,
) {
  const counts: unknown[] = [];
  for (let index = 0; index < count; index++) {
    counts.push(runBlock(counter, world));
    runBlock(note, world, { value: '1/4' });
  }
  return counts;
}

test('bar count is the bar this thread is in, from 1, counted exactly', () => {
  const world = makeFakeWorld();
  runBlock(setMeter, world, { beats: 3, value: '1/4' });

  expect(countEachQuarter(world, 7, barCount)).toEqual([1, 1, 1, 2, 2, 2, 3]);
});

test('"A pickup of 1/4 in 4/4 means the first note falls on beat 4 of bar 0": counts are 0 until it ends', () => {
  const world = makeFakeWorld();
  runBlock(pickup, world, { length: QUARTER });

  expect(countEachQuarter(world, 3)).toEqual([0, 1, 2].map((count) => makeFraction(count, 1)));
});

test('"Each thread counts beats and bars exactly, as fractions, starting after the pickup"', () => {
  const world = makeFakeWorld();
  runBlock(pickup, world, { length: makeFraction(1, 2) });

  expect(countEachQuarter(world, 7, barCount)).toEqual([0, 0, 1, 1, 1, 1, 2]);
});

test('with a pickup of 1/8, every beat falls 1/8 later than without one', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(pickup, world, { length: makeFraction(1, 8) });
  runBlock(onEveryBeat, world, { action: 'Clap' });

  runBlock(note, world, { value: '1/2' });

  // At 90 quarter notes a minute, 1/8 is 1/3 second and a beat is 2/3 second.
  expect(world.started.map((started) => started.runTime)).toEqual([1 / 3, 1]);
});

test('a note with 20,000 beats inside it starts at most 10,000 actions, so the page never freezes', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });
  runBlock(onEveryBeat, world, { action: 'Clap' });

  runBlock(note, world, { value: 5000 });

  expect(world.started).toHaveLength(10_000);
});
