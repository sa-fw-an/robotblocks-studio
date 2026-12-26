import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import pitch from '../blocks/pitch';
import setTemperament from '../blocks/set-temperament';
import temperamentLength from '../blocks/temperament-length';
import memory from '../memory';
import { C4_SEMITONE, hertzOf } from '../pitch-hertz';
import { makeFakeWorld, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = { name: 'C', octave: 4 };
const C4_HZ = hertzOf(C4_SEMITONE, 440);
const JUST_MAJOR_SCALE = '1/1 9/8 5/4 4/3 3/2 5/3 15/8';

function bookedHertz(world: FakeWorld): number[] {
  return world.sound.notes.map((booking) => booking.hz);
}

test('set-temperament tunes the later pitches: in just intonation mi 4 is 5/4 above C4, which is 264', () => {
  const world = makeFakeWorld();
  runBlock(pitch, world, { pitch: 'mi 4' });

  runBlock(setTemperament, world, { temperament: 'just', base: C4 });
  runBlock(pitch, world, { pitch: 'mi 4' });

  expect(bookedHertz(world)[0]).toBeCloseTo(hertzOf(C4_SEMITONE + 4, 440), 10);
  expect(bookedHertz(world)[1]).toBeCloseTo((264 * 5) / 4, 10);
});

test('set-temperament counts from its base pitch: re 5 is a pure fifth above G4, which takes its hertz from A', () => {
  const world = makeFakeWorld();

  runBlock(setTemperament, world, { temperament: 'pythagorean', base: { name: 'G', octave: 4 } });
  runBlock(pitch, world, { pitch: 're 5' });

  const g4 = (440 * 16) / 27;
  expect(bookedHertz(world)[0]).toBeCloseTo(((g4 * 3) / 2) * (3 / 2), 10);
});

test('a custom temperament comes from its setting and may have any number of steps', () => {
  const world = makeFakeWorld({ settings: { 'custom-temperament': JUST_MAJOR_SCALE } });

  runBlock(setTemperament, world, { temperament: 'custom', base: C4 });
  runBlock(pitch, world, { pitch: 'mi 4' });

  expect(runBlock(temperamentLength, world)).toBe(7);
  expect(bookedHertz(world)[0]).toBeCloseTo((C4_HZ * 5) / 4, 10);
});

test('an old project with no custom octave saved repeats the custom temperament at 2/1', () => {
  const world = makeFakeWorld({ settings: { 'custom-temperament': JUST_MAJOR_SCALE } });

  runBlock(setTemperament, world, { temperament: 'custom', base: C4 });
  runBlock(pitch, world, { pitch: 'mi 5' });

  expect(bookedHertz(world)[0]).toBeCloseTo(((C4_HZ * 5) / 4) * 2, 10);
});

test('a custom octave of 3/1 plays mi 5 three times mi 4, and mi 3 a third of it', () => {
  const settings = { 'custom-temperament': JUST_MAJOR_SCALE, 'custom-octave': '3/1' };
  const world = makeFakeWorld({ settings });

  runBlock(setTemperament, world, { temperament: 'custom', base: C4 });
  runBlock(pitch, world, { pitch: 'mi 5' });
  runBlock(pitch, world, { pitch: 'mi 3' });

  expect(bookedHertz(world)[0]).toBeCloseTo(((C4_HZ * 5) / 4) * 3, 10);
  expect(bookedHertz(world)[1]).toBeCloseTo((C4_HZ * 5) / 4 / 3, 10);
});

test('set-temperament stops the thread when the custom ratios cannot be read, or the name is unknown', () => {
  const unreadable = makeFakeWorld({ settings: { 'custom-temperament': '3/2 1/1' } });
  expect(() => runBlock(setTemperament, unreadable, { temperament: 'custom', base: C4 })).toThrow(
    new FakeFailure('notTemperament', { value: 'custom' }),
  );
  expect(() => runBlock(setTemperament, makeFakeWorld(), { temperament: 'odd', base: C4 })).toThrow(
    new FakeFailure('notTemperament', { value: 'odd' }),
  );
});

test('the temperament setting tunes every thread that sets none; unreadable custom ratios play in equal temperament', () => {
  const meantone = makeFakeWorld({ settings: { temperament: 'meantone' } });
  const broken = makeFakeWorld({ settings: { temperament: 'custom', 'custom-temperament': '' } });

  runBlock(pitch, meantone, { pitch: 'mi 4' });
  runBlock(pitch, broken, { pitch: 'A4' });

  expect(bookedHertz(meantone)[0]).toBeCloseTo((C4_HZ * 5) / 4, 10);
  expect(bookedHertz(broken)).toEqual([440]);
});

test('temperament-length gives the steps in one octave: 12 for equal, 31 for equal-31', () => {
  const world = makeFakeWorld();
  expect(runBlock(temperamentLength, world)).toBe(12);

  runBlock(setTemperament, world, { temperament: 'equal-31', base: C4 });

  expect(runBlock(temperamentLength, world)).toBe(31);
});

test('the A4 tuning setting moves every temperament with it', () => {
  const world = makeFakeWorld({ settings: { a4: 432, temperament: 'just' } });

  runBlock(pitch, world, { pitch: 'do 4' });

  expect(bookedHertz(world)[0]).toBeCloseTo((432 * 3) / 5, 10);
});

test('A thread started by when-i-receive copies the temperament and modes from the sender', () => {
  expect(memory.copyFromStarter).toEqual(expect.arrayContaining(['temperament', 'modes']));
});
