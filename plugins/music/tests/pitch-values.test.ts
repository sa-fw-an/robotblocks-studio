import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import consonantStepDown from '../blocks/consonant-step-down';
import consonantStepUp from '../blocks/consonant-step-up';
import deltaPitch from '../blocks/delta-pitch';
import numberToOctave from '../blocks/number-to-octave';
import numberToPitch from '../blocks/number-to-pitch';
import pitch from '../blocks/pitch';
import pitchToHertz from '../blocks/pitch-to-hertz';
import randomSolfege from '../blocks/random-solfege';
import setPitchNumberOffset from '../blocks/set-pitch-number-offset';
import setKey from '../blocks/set-key';
import setTemperament from '../blocks/set-temperament';
import yToPitch from '../blocks/y-to-pitch';
import musicMemory from '../memory';
import { makeFakeWorld, runBlock } from './fake-world';

const C4 = { name: 'C', octave: 4 };

test('number-to-pitch names the pitch `pitch-number` plays: 7 is sol 4', () => {
  const world = makeFakeWorld();

  expect(runBlock(numberToPitch, world, { number: 7 })).toEqual({ name: 'sol', octave: 4 });
  expect(runBlock(numberToPitch, world, { number: -1 })).toEqual({ name: 'ti', octave: 3 });
  expect(runBlock(numberToPitch, world, { number: 6.5 })).toEqual({ name: 'sol', octave: 4 });
  expect(runBlock(numberToOctave, world, { number: 11.5 })).toBe(5);
});

test('number-to-pitch spells with flats in every key: 6 in B major is sol♭ 4', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'B', mode: 'major' });

  expect(runBlock(numberToPitch, world, { number: 6 })).toEqual({ name: 'solb', octave: 4 });
  runBlock(setKey, world, { key: 'D', mode: 'major' });
  expect(runBlock(numberToPitch, world, { number: 9 })).toEqual({ name: 'la', octave: 4 });
  expect(runBlock(numberToPitch, world, { number: 1 })).toEqual({ name: 'reb', octave: 4 });
});

test('number-to-octave gives the octave of that pitch, and both follow the pitch number offset', () => {
  const world = makeFakeWorld();
  expect(runBlock(numberToOctave, world, { number: 12 })).toBe(5);

  runBlock(setPitchNumberOffset, world, { pitch: { name: 'C', octave: 2 } });

  expect(runBlock(numberToOctave, world, { number: 12 })).toBe(3);
  expect(runBlock(numberToPitch, world, { number: 0 })).toEqual({ name: 'do', octave: 2 });
});

test('y-to-pitch gives the staff pitch at a height: C4 at 0, one letter up every 12.5', () => {
  const world = makeFakeWorld();
  const pitchAt = (y: number) => runBlock(yToPitch, world, { y });

  expect(pitchAt(0)).toEqual(C4);
  expect(pitchAt(12.5)).toEqual({ name: 'D', octave: 4 });
  expect(pitchAt(87.5)).toEqual({ name: 'C', octave: 5 });
  expect(pitchAt(-12.5)).toEqual({ name: 'B', octave: 3 });
});

test('y-to-pitch spells the staff pitch as the key does: F in G major is F♯', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'G', mode: 'major' });

  expect(runBlock(yToPitch, world, { y: 37.5 })).toEqual({ name: 'F#', octave: 4 });
});

test('pitch-to-hertz gives the hertz in the thread’s temperament: E4 is 5/4 above C4, which is 264, in just intonation', () => {
  const world = makeFakeWorld();
  expect(runBlock(pitchToHertz, world, { pitch: 'A4' })).toBe(440);
  expect(runBlock(pitchToHertz, world, { pitch: 300 })).toBe(300);

  runBlock(setTemperament, world, { temperament: 'just', base: C4 });

  expect(runBlock(pitchToHertz, world, { pitch: 'E4' })).toBeCloseTo((264 * 5) / 4, 10);
});

test('pitch-to-hertz stops the thread when its value is not a pitch', () => {
  expect(() => runBlock(pitchToHertz, makeFakeWorld(), { pitch: 'loud' })).toThrow(
    new FakeFailure('notPitch', { value: 'loud' }),
  );
});

test('delta-pitch gives the semitones between the last two pitches, 0 before two have played', () => {
  const world = makeFakeWorld();
  runBlock(pitch, world, { pitch: 'sol 4' });
  expect(runBlock(deltaPitch, world)).toBe(0);

  runBlock(pitch, world, { pitch: 'mi 4' });

  expect(runBlock(deltaPitch, world)).toBe(-3);
});

test('consonant-step-up and -down give the semitones to the next scale notes from the last pitch', () => {
  const world = makeFakeWorld();
  expect(runBlock(consonantStepUp, world)).toBe(2);

  runBlock(pitch, world, { pitch: 'ti 4' });
  expect(runBlock(consonantStepUp, world)).toBe(1);

  runBlock(pitch, world, { pitch: 'do 5' });
  expect(runBlock(consonantStepDown, world)).toBe(-1);
});

test("consonant-step-up in a beat helper steps from its owner's last pitch", () => {
  const owner = makeFakeWorld();
  runBlock(pitch, owner, { pitch: 'ti 4' });
  const helper = makeFakeWorld();
  helper.ctx.sharedMemory(musicMemory).beatHelperOwners['1'] = { thread: 2, home: 's2' };
  helper.ctx.memoryOf = (_thread, definition) => owner.ctx.memory(definition);

  expect(runBlock(consonantStepUp, helper)).toBe(1);
});

test('random solfège picks a name from the first up to the second, both included', () => {
  const world = makeFakeWorld();
  const picks = [0, 0.5, 0.99].map((chance) => {
    world.ctx.random = () => chance;
    return runBlock(randomSolfege, world, { from: 're', to: 'sol' });
  });

  expect(picks).toEqual(['re', 'fa', 'sol']);
});

test('random solfège from sol to re goes on into the next octave', () => {
  const world = makeFakeWorld();
  world.ctx.random = () => 0.99;

  expect(runBlock(randomSolfege, world, { from: 'sol', to: 're' })).toBe('re');
  world.ctx.random = () => 0.4;
  expect(runBlock(randomSolfege, world, { from: 'sol', to: 're' })).toBe('ti');
});
