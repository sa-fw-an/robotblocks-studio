import { expect, test } from 'vitest';
import { readTemperamentJson, writeTemperamentJson } from '../temperament-json';
import { writtenStep } from '../temperament-steps';

const SHOWN = { steps: ['1/1', '5/4', '3/2'].map(writtenStep), octave: writtenStep('2/1') };

test('a .json file holds the name, the count of pitches, and their ratios from 1 to the octave', () => {
  expect(JSON.parse(writeTemperamentJson('mine', SHOWN))).toEqual({
    name: 'mine',
    pitchNumber: 3,
    ratios: [1, 1.25, 1.5, 2],
  });
});

test('a .json file reads back into the custom temperament', () => {
  expect(readTemperamentJson(writeTemperamentJson('mine', SHOWN))).toEqual({
    ratios: ['1/1', '1.25', '1.5'],
    octave: '2',
  });
});

test('a .json file that is broken, falls, or does not start at 1 is refused', () => {
  const bad = { problem: 'badJson' };
  expect(readTemperamentJson('nope')).toEqual(bad);
  expect(readTemperamentJson('[1, 2]')).toEqual(bad);
  expect(readTemperamentJson('{"pitchNumber": 2, "ratios": [1, 1.5, 1.2]}')).toEqual(bad);
  expect(readTemperamentJson('{"pitchNumber": 1, "ratios": [1.1, 2]}')).toEqual(bad);
  expect(readTemperamentJson('{"pitchNumber": 2, "ratios": [1, "1.5", 2]}')).toEqual(bad);
  expect(readTemperamentJson('{"pitchNumber": 9999, "ratios": []}')).toEqual(bad);
});
