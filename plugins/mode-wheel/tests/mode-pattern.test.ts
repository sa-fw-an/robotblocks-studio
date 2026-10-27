import { expect, test } from 'vitest';
import {
  findModeName,
  gapsOf,
  invertSteps,
  rotateSteps,
  stepsOfMode,
  toggleStep,
} from '../mode-pattern';
import type { ModeSteps } from '../mode-pattern';
import { playOrder } from '../play-mode';

function major(): ModeSteps {
  return stepsOfMode('major') ?? [];
}

test('major has the gaps 2 2 1 2 2 2 1', () => {
  expect(gapsOf(major())).toEqual([2, 2, 1, 2, 2, 2, 1]);
});

test('turning major right gives locrian, as on v3’s wheel', () => {
  expect(findModeName(rotateSteps(major(), 1))).toBe('locrian');
});

test('turning left goes on until a note reaches the tonic: major gives dorian', () => {
  expect(findModeName(rotateSteps(major(), -1))).toBe('dorian');
});

test('inverting major mirrors it around the tonic, which gives phrygian', () => {
  expect(findModeName(invertSteps(major()))).toBe('phrygian');
});

test('the tonic stays in the mode when it is toggled', () => {
  expect(toggleStep(major(), 0)).toEqual(major());
});

test('toggling a step out of major leaves a mode with no name', () => {
  expect(findModeName(toggleStep(major(), 4))).toBeUndefined();
});

test('music’s other names for a mode work, like minor for natural minor', () => {
  expect(gapsOf(stepsOfMode('minor') ?? [])).toEqual([2, 1, 2, 2, 1, 2, 2]);
  expect(stepsOfMode('hirajoshi')).toBeUndefined();
});

test('Play goes up the mode, plays the octave, then comes back down, as v3 does', () => {
  const pentatonic = stepsOfMode('major-pentatonic') ?? [];

  expect(playOrder(pentatonic)).toEqual([0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0]);
});
