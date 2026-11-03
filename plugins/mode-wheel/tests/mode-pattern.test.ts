import { expect, test } from 'vitest';
import {
  STEPS_PER_OCTAVE,
  findModeName,
  invertSteps,
  rotateSteps,
  stepsOfMode,
  toggleStep,
} from '../mode-pattern';
import type { ModeSteps } from '../mode-pattern';
import { playOrder } from '../play-mode';
import { MODES_STAND_IN } from './modes-stand-in';

function major(): ModeSteps {
  return stepsOfMode('major', MODES_STAND_IN) ?? [];
}

// The semitone gaps between the notes of a mode, back round to the octave: major is 2 2 1 2 2 2 1.
function gapsOf(steps: ModeSteps): number[] {
  const inMode = steps.flatMap((isIn, step) => (isIn ? [step] : []));
  return inMode.map((step, index) => (inMode[index + 1] ?? STEPS_PER_OCTAVE) - step);
}

test('major has the gaps 2 2 1 2 2 2 1', () => {
  expect(gapsOf(major())).toEqual([2, 2, 1, 2, 2, 2, 1]);
});

test('turning major right gives locrian', () => {
  expect(findModeName(rotateSteps(major(), 1), MODES_STAND_IN)).toBe('locrian');
});

test('turning left goes on until a note reaches the tonic: major gives dorian', () => {
  expect(findModeName(rotateSteps(major(), -1), MODES_STAND_IN)).toBe('dorian');
});

test('inverting major mirrors it around the tonic, which gives phrygian', () => {
  expect(findModeName(invertSteps(major()), MODES_STAND_IN)).toBe('phrygian');
});

test('the tonic stays in the mode when it is toggled', () => {
  expect(toggleStep(major(), 0)).toEqual(major());
});

test('toggling a step out of major leaves a mode with no name', () => {
  expect(findModeName(toggleStep(major(), 4), MODES_STAND_IN)).toBeUndefined();
});

test('music’s other names for a mode work, like minor for natural minor', () => {
  expect(gapsOf(stepsOfMode('minor', MODES_STAND_IN) ?? [])).toEqual([2, 1, 2, 2, 1, 2, 2]);
  expect(stepsOfMode('no-such-mode', MODES_STAND_IN)).toBeUndefined();
});

test('every mode in music’s list loads, like hirajoshi, and the wheel names it', () => {
  const hirajoshi = stepsOfMode('hirajoshi', MODES_STAND_IN) ?? [];

  expect(gapsOf(hirajoshi)).toEqual([1, 4, 1, 4, 2]);
  expect(findModeName(hirajoshi, MODES_STAND_IN)).toBe('hirajoshi');
});

test('Play goes up the mode, plays the octave, then comes back down', () => {
  const pentatonic = stepsOfMode('major-pentatonic', MODES_STAND_IN) ?? [];

  expect(playOrder(pentatonic)).toEqual([0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0]);
});
