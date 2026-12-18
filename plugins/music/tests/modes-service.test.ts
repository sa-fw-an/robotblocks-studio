import { expect, test } from 'vitest';
import pitch from '../blocks/pitch';
import pitchNumber from '../blocks/pitch-number';
import { MODE_NAMES, modeOffsets } from '../modes';
import {
  listEqualTemperaments,
  makeModesService,
  modeStepsIn,
  modeStepsInTemperament,
  stepNamesOf,
} from '../modes-service';

test('in 12 steps every mode keeps its semitones', () => {
  for (const mode of MODE_NAMES) expect(modeStepsIn(mode, 12)).toEqual(modeOffsets(mode));
});

test('in 19 steps major has whole steps of 3 and half steps of 2', () => {
  expect(modeStepsIn('major', 19)).toEqual([0, 3, 6, 8, 11, 14, 17]);
});

test('in 31 steps harmonic minor keeps its spelled notes: E♭ 8, A♭ 21, B 28', () => {
  expect(modeStepsIn('harmonic-minor', 31)).toEqual([0, 5, 8, 13, 18, 21, 28]);
});

test('in 19 steps a sharp and a flat are different steps: whole tone has F♯ 9, not G♭ 10', () => {
  expect(modeStepsIn('whole-tone', 19)).toEqual([0, 3, 6, 9, 12, 15]);
});

test('in 5 steps notes that share a step count once, so major has 5 notes', () => {
  expect(modeStepsIn('major', 5)).toEqual([0, 1, 2, 3, 4]);
});

test('the music.modes service lists every mode in steps, each saying its steps to the octave', () => {
  const modes = makeModesService().listModesInSteps(17);

  expect(modes.map((mode) => mode.name)).toEqual(MODE_NAMES);
  expect(modes.find((mode) => mode.name === 'major')).toEqual({
    name: 'major',
    steps: [0, 3, 6, 7, 10, 13, 16],
    stepsPerOctave: 17,
  });
});

test('the equal temperaments are listed fewest steps first, 12 as equal', () => {
  expect(listEqualTemperaments()).toEqual([
    { temperament: 'equal-5', stepsPerOctave: 5 },
    { temperament: 'equal-7', stepsPerOctave: 7 },
    { temperament: 'equal', stepsPerOctave: 12 },
    { temperament: 'equal-17', stepsPerOctave: 17 },
    { temperament: 'equal-19', stepsPerOctave: 19 },
    { temperament: 'equal-31', stepsPerOctave: 31 },
  ]);
});

test('pitch and pitch-number belong inside define-mode too, so a made mode shows no warning', () => {
  expect(pitch.belongsInside).toContain('music.define-mode');
  expect(pitchNumber.belongsInside).toContain('music.define-mode');
});

test('in 1/3-comma meantone each note finds its own named step: C major has D 3, E 6, F 8', () => {
  expect(modeStepsInTemperament('major', 'meantone-third')).toEqual([0, 3, 6, 8, 11, 14, 17]);
});

test('in 1/3-comma meantone a sharp and a flat are different steps: whole tone has F♯ 9, G♯ 12', () => {
  expect(modeStepsInTemperament('whole-tone', 'meantone-third')).toEqual([0, 3, 6, 9, 12, 15]);
});

test('in a 12-note tuning like just intonation the modes keep their semitones', () => {
  expect(modeStepsInTemperament('dorian', 'just')).toEqual(modeOffsets('dorian'));
  expect(modeStepsInTemperament('major', 'equal-19')).toEqual([0, 3, 6, 8, 11, 14, 17]);
});

test('a tuning that names its notes gives them as a pitch slot saves them; the equal ones give none', () => {
  expect(stepNamesOf('just')?.slice(0, 4)).toEqual(['C', 'Db', 'D', 'Eb']);
  expect(stepNamesOf('meantone-quarter')).toHaveLength(21);
  expect(stepNamesOf('meantone')).toHaveLength(12);
  expect(stepNamesOf('equal-19')).toBeUndefined();
});

test('the service lists every mode in a tuning with its step count', () => {
  const modes = makeModesService().listModesInTemperament('meantone-quarter');

  expect(modes.map((mode) => mode.name)).toEqual(MODE_NAMES);
  expect(modes[0]?.stepsPerOctave).toBe(21);
});
