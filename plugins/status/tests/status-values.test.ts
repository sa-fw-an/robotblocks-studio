import type { ThreadStatus } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listFields, valueText } from '../status-values';

const YES_NO = { yes: 'yes', no: 'no' };

test.each([
  ['a fraction', { top: 3, bottom: 4 }, '3/4'],
  ['a whole-number fraction, like a variable counted up by change-by,', { top: 4, bottom: 1 }, '4'],
  ['a pitch', { name: 'sol', octave: 4 }, 'sol 4'],
  ['a value not set yet', null, '–'],
  ['a long number', 1 / 3, '0.33'],
  ['a meter', { beatsPerBar: 3, beatValue: { top: 1, bottom: 4 } }, '3 1/4'],
  ['yes', true, 'yes'],
  ['a list', [1, 2], '1, 2'],
])('%s shows as short text', (_name, value, text) => {
  expect(valueText(value, YES_NO)).toBe(text);
});

test('the columns are every field any thread shows, in the order they first appear', () => {
  const threads: ThreadStatus[] = [
    { id: 1, name: 'a', stack: 's1', home: 's1', time: 0, fields: { 'music.tempo': 90 } },
    {
      id: 2,
      name: 'b',
      stack: 's2',
      home: 's2',
      time: 0,
      fields: { 'music.key': 'C', 'music.tempo': 60 },
    },
  ];

  expect(listFields(threads)).toEqual(['music.tempo', 'music.key']);
});

test('the sounding pitches, which only the Harmony row reads, are no column', () => {
  const threads: ThreadStatus[] = [
    {
      id: 1,
      name: 'a',
      stack: 's1',
      home: 's1',
      time: 0,
      fields: { 'music.tempo': 90, 'music.sounding': { semitones: [55], since: 0, before: [] } },
    },
  ];

  expect(listFields(threads)).toEqual(['music.tempo']);
});
