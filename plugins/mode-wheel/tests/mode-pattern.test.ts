import { expect, test } from 'vitest';
import { gapsOf } from '../mode-files';
import {
  findModeName,
  invertSteps,
  offsetsOf,
  rescaleSteps,
  rotateSteps,
  stepsOfMode,
  stepsOfOffsets,
  toggleStep,
} from '../mode-pattern';
import type { ModeSteps } from '../mode-pattern';
import { playOrder } from '../play-mode';
import { modesInSteps } from './modes-stand-in';

const MODES_STAND_IN = modesInSteps(12);

function major(): ModeSteps {
  return stepsOfMode('major', MODES_STAND_IN) ?? [];
}

test('the gaps of major are 2 2 1 2 2 2 1 in 12 steps, and 3 3 2 3 3 3 2 in 19', () => {
  const major19 = stepsOfMode('major', modesInSteps(19)) ?? [];

  expect(gapsOf(major())).toEqual([2, 2, 1, 2, 2, 2, 1]);
  expect(gapsOf(major19)).toEqual([3, 3, 2, 3, 3, 3, 2]);
});

test('turning goes on until a note reaches the tonic: major gives locrian to the right, dorian to the left', () => {
  expect(findModeName(rotateSteps(major(), 1), MODES_STAND_IN)).toBe('locrian');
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

test('Play goes up the mode to the octave, step 12 of 12 or 19 of 19, then comes back down', () => {
  expect(playOrder(stepsOfOffsets([0, 4, 7], 12))).toEqual([0, 4, 7, 12, 7, 4, 0]);
  expect(playOrder(stepsOfOffsets([0, 8], 19))).toEqual([0, 8, 19, 8, 0]);
});

test('turning and inverting work in any number of steps: major in 19 turned left is dorian', () => {
  const major19 = stepsOfMode('major', modesInSteps(19)) ?? [];

  expect(findModeName(rotateSteps(major19, -1), modesInSteps(19))).toBe('dorian');
  expect(invertSteps(stepsOfOffsets([0, 3], 19))).toEqual(stepsOfOffsets([0, 16], 19));
});

test('a mode with no name moves each note to the nearest step of the new octave', () => {
  expect(offsetsOf(rescaleSteps(stepsOfOffsets([0, 1, 6], 12), 24))).toEqual([0, 2, 12]);
  expect(offsetsOf(rescaleSteps(stepsOfOffsets([0, 1, 2], 12), 5))).toEqual([0, 1]);
});
