import { expect, test } from 'vitest';
import numberToPitch from '../blocks/number-to-pitch';
import pitchNumber from '../blocks/pitch-number';
import setTemperament from '../blocks/set-temperament';
import { makeFakeWorld, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = { name: 'C', octave: 4 };
const NINETEEN_STEPS = Array.from({ length: 19 }, (_step, step) => step);

function inTemperament(temperament: string): FakeWorld {
  const world = makeFakeWorld();
  runBlock(setTemperament, world, { temperament, base: C4 });
  return world;
}

function playedNames(world: FakeWorld): unknown[] {
  return world.sent
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => (message.data as { pitches: string[] }).pitches[0]);
}

test('in equal-19 pitch numbers 0 to 18 play the 19 steps of the octave above C4', () => {
  const world = inTemperament('equal-19');

  for (const number of NINETEEN_STEPS) runBlock(pitchNumber, world, { number });

  const hertz = world.sound.notes.map((booking) => booking.hz);
  // A4 is 14 steps above C4 in 19 steps.
  const expected = NINETEEN_STEPS.map((step) => 440 * 2 ** ((step - 14) / 19));
  hertz.forEach((hz, index) => {
    expect(hz).toBeCloseTo(expected[index] ?? 0, 8);
  });
});

test('in equal-19 pitch numbers are named by their step, plain letters first, then flats', () => {
  const world = inTemperament('equal-19');

  for (const number of [0, 1, 2, 3, 7, 18, 19]) runBlock(pitchNumber, world, { number });

  expect(playedNames(world)).toEqual(['do 4', 'do♯ 4', 're♭ 4', 're 4', 'fa♭ 4', 'do♭ 5', 'do 5']);
});

test('in equal-31 a step with no single sharp or flat is named with a double one', () => {
  const world = inTemperament('equal-31');

  runBlock(pitchNumber, world, { number: 1 });

  expect(playedNames(world)).toEqual(['re♭♭ 4']);
});

test('number-to-pitch names the same pitch pitch-number plays in equal-19', () => {
  const world = inTemperament('equal-19');

  expect(runBlock(numberToPitch, world, { number: 2 })).toEqual({ name: 'reb', octave: 4 });
});
