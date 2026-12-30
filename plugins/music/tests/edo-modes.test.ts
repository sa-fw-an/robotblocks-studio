import { expect, test } from 'vitest';
import arpeggio from '../blocks/arpeggio';
import chord from '../blocks/chord';
import consonantStepDown from '../blocks/consonant-step-down';
import consonantStepUp from '../blocks/consonant-step-up';
import defineMode from '../blocks/define-mode';
import invert from '../blocks/invert';
import measureScalar from '../blocks/measure-scalar';
import modeLength from '../blocks/mode-length';
import nthModalPitch from '../blocks/nth-modal-pitch';
import pitch from '../blocks/pitch';
import pitchAs from '../blocks/pitch-as';
import pitchNumber from '../blocks/pitch-number';
import scalarDeltaPitch from '../blocks/scalar-delta-pitch';
import scalarTranspose from '../blocks/scalar-transpose';
import scaleDegree from '../blocks/scale-degree';
import setKey from '../blocks/set-key';
import setTemperament from '../blocks/set-temperament';
import stepPitch from '../blocks/step-pitch';
import yToPitch from '../blocks/y-to-pitch';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = { name: 'C', octave: 4 };
type MouthRun = ReturnType<typeof mouthOf>;

function pitchNumbers(numbers: readonly number[]): MouthRun {
  return mouthOf(
    ...numbers.map((number): [typeof pitchNumber, { number: number }] => [pitchNumber, { number }]),
  );
}

// Sets equal-19, makes a mode of these pitch numbers and sets C in it; the later mouths run after.
function inEqual19Mode(numbers: readonly number[], laterMouths: MouthRun[] = []): FakeWorld {
  const world = makeFakeWorld({ mouths: [pitchNumbers(numbers), ...laterMouths] });
  runBlock(setTemperament, world, { temperament: 'equal-19', base: C4 });
  runBlock(defineMode, world, { name: 'nineteen' });
  runBlock(setKey, world, { key: 'C', mode: 'nineteen' });
  return world;
}

function playedNames(world: FakeWorld): unknown[] {
  return world.sent
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => (message.data as { pitches: string[] }).pitches[0]);
}

const ALL_19 = Array.from({ length: 19 }, (_step, step) => step);
// The major scale in 19 steps: whole steps of 3 and half steps of 2.
const MAJOR_19 = [0, 3, 6, 8, 11, 14, 17];

test('in equal-19 define-mode of pitch numbers 0 to 18 makes a 19-note mode', () => {
  const world = inEqual19Mode(ALL_19);

  expect(runBlock(modeLength, world)).toBe(19);
});

test('in a 19-note mode of equal-19 each step-pitch step is a 19th of an octave: 2 up from sol 4 is la♭ 4', () => {
  const world = inEqual19Mode(ALL_19);

  runBlock(stepPitch, world, { steps: 2 });

  expect(playedNames(world)).toEqual(['la♭ 4']);
});

test('in a 19-note mode of equal-19 scalar-transpose 1 moves mi 4 up one step to fa♭ 4', () => {
  const world = inEqual19Mode(ALL_19, [mouthOf([pitch, { pitch: 'mi 4' }])]);

  runBlock(scalarTranspose, world, { steps: 1 });

  expect(playedNames(world)).toEqual(['fa♭ 4']);
});

test('in a 7-note mode of equal-19 step-pitch walks its notes: up from sol 4 is la 4, then ti 4', () => {
  const world = inEqual19Mode(MAJOR_19);

  runBlock(stepPitch, world, { steps: 1 });
  runBlock(stepPitch, world, { steps: 2 });

  expect(runBlock(modeLength, world)).toBe(7);
  expect(playedNames(world)).toEqual(['la 4', 'ti 4']);
});

test('in a 19-note mode of equal-19 nth-modal-pitch and scale-degree count its steps', () => {
  const world = inEqual19Mode(ALL_19);

  runBlock(nthModalPitch, world, { number: 5, octave: 4 });
  runBlock(scaleDegree, world, { degree: 19, octave: 4 });

  expect(playedNames(world)).toEqual(['mi♭ 4', 'do♭ 5']);
});

test('in a 19-note mode of equal-19 scalar invert mirrors by its steps: re 4 around do 4 is ti♭ 3', () => {
  const world = inEqual19Mode(ALL_19, [mouthOf([pitch, { pitch: 're 4' }])]);

  runBlock(invert, world, { pitch: 'do 4', style: 'scalar' });

  expect(playedNames(world)).toEqual(['ti♭ 3']);
});

test('in equal-19 even and odd invert mirror by its steps: do♯ 4 around do 4 is do♭ 4', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'do# 4' }]), mouthOf([pitch, { pitch: 'do# 4' }])],
  });
  runBlock(setTemperament, world, { temperament: 'equal-19', base: C4 });

  runBlock(invert, world, { pitch: 'do 4', style: 'even' });
  runBlock(invert, world, { pitch: 'do 4', style: 'odd' });

  expect(playedNames(world)).toEqual(['do♭ 4', 'do 4']);
});

test('in a 19-note mode of equal-19 measure-scalar counts its steps: do 4 to mi 4 is 6', () => {
  const world = inEqual19Mode(ALL_19);

  expect(runBlock(measureScalar, world, { from: 'do 4', to: 'mi 4' })).toBe(6);
});

test('in a 19-note mode of equal-19 scalar-delta-pitch counts its steps: mi 4 down to do 4 is -6', () => {
  const world = inEqual19Mode(ALL_19);

  runBlock(pitch, world, { pitch: 'mi 4' });
  runBlock(pitch, world, { pitch: 'do 4' });

  expect(runBlock(scalarDeltaPitch, world)).toBe(-6);
});

test('in a 7-note mode of equal-19 a scalar chord builds on its notes: triad-root on do 4 is do, mi, sol', () => {
  const world = inEqual19Mode(MAJOR_19, [mouthOf([pitch, { pitch: 'do 4' }])]);

  runBlock(chord, world, { chord: 'triad-root' });

  const pitches = world.sent.find((message) => message.name === 'music.notePlayed')?.data;
  expect(pitches).toMatchObject({ pitches: ['do 4', 'mi 4', 'sol 4'] });
});

test('in a 7-note mode of equal-19 a scalar arpeggio walks its notes: triad-root on re 4 is re, fa, la', () => {
  const world = inEqual19Mode(MAJOR_19, [mouthOf([pitch, { pitch: 're 4' }])]);

  runBlock(arpeggio, world, { chord: 'triad-root' });

  expect(playedNames(world)).toEqual(['re 4', 'fa 4', 'la 4']);
});

test('in a 7-note mode of equal-19 consonant steps give semitones to its next notes: mi 4 to fa 4 is 1', () => {
  const world = inEqual19Mode(MAJOR_19);

  runBlock(pitch, world, { pitch: 'mi 4' });

  expect(runBlock(consonantStepUp, world)).toBe(1);
  expect(runBlock(consonantStepDown, world)).toBe(-2);
});

test('in a 19-note mode of equal-19 pitch-as counts scale facts in its steps: mi 4 is degree 7', () => {
  const world = inEqual19Mode(ALL_19);
  const factOfMi = (as: string) => runBlock(pitchAs, world, { pitch: 'mi 4', as });

  expect(factOfMi('scalar-class')).toBe(7);
  expect(factOfMi('scale-degree')).toBe('7');
  expect(factOfMi('nth-degree')).toBe(6);
});

test('in a 7-note mode of equal-19 the pitch block reads a number as its degree: 3 is E 4, 8 is C 5', () => {
  const world = inEqual19Mode(MAJOR_19);

  runBlock(pitch, world, { pitch: 3 });
  runBlock(pitch, world, { pitch: 8 });

  expect(playedNames(world)).toEqual(['E 4', 'C 5']);
});

test('in a 7-note mode of equal-19 y-to-pitch spells the staff letter as the mode does: E at 25 is E 4', () => {
  const world = inEqual19Mode(MAJOR_19);

  expect(runBlock(yToPitch, world, { y: 25 })).toEqual({ name: 'E', octave: 4 });
});

test('in equal-31 a mode of pitch numbers counts its own steps: scale-degree 4, step 13, is fa 4', () => {
  const world = makeFakeWorld({ mouths: [pitchNumbers([0, 5, 10, 13, 18, 23, 28])] });
  runBlock(setTemperament, world, { temperament: 'equal-31', base: C4 });
  runBlock(defineMode, world, { name: 'thirty-one' });
  runBlock(setKey, world, { key: 'C', mode: 'thirty-one' });

  runBlock(scaleDegree, world, { degree: 4, octave: 4 });

  expect(runBlock(modeLength, world)).toBe(7);
  expect(playedNames(world)).toEqual(['fa 4']);
});

test('set key counts the third of a 19-note mode in its own steps: the major scale is told to sheet music as major', () => {
  const world = inEqual19Mode(MAJOR_19);

  expect(world.sent).toMatchObject([{ name: 'music.keyChanged', data: { mode: 'major' } }]);
});
