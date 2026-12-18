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

test('in 19 steps major has 19 wedges and gaps of 3 and 2', () => {
  const major19 = stepsOfMode('major', modesInSteps(19)) ?? [];

  expect(major19).toHaveLength(19);
  expect(gapsOf(major19)).toEqual([3, 3, 2, 3, 3, 3, 2]);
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

test('Play in 19 steps ends the way up on step 19, the octave', () => {
  expect(playOrder(stepsOfOffsets([0, 8], 19))).toEqual([0, 8, 19, 8, 0]);
});
