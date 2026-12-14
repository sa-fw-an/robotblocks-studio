import type { ThreadStatus } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listFields, valueText } from '../status-values';

const YES_NO = { yes: 'yes', no: 'no' };

test('a fraction shows as top over bottom, and a pitch as its name and octave', () => {
  expect(valueText({ top: 3, bottom: 4 }, YES_NO)).toBe('3/4');
  expect(valueText({ name: 'sol', octave: 4 }, YES_NO)).toBe('sol 4');
});

test('a value not set yet shows as a dash, and numbers keep at most 2 decimals', () => {
  expect(valueText(null, YES_NO)).toBe('–');
  expect(valueText(1 / 3, YES_NO)).toBe('0.33');
});

test('a meter shows its parts: beats, then the beat value', () => {
  expect(valueText({ beatsPerBar: 3, beatValue: { top: 1, bottom: 4 } }, YES_NO)).toBe('3 1/4');
});

test('yes/no values use the words given, and lists join with commas', () => {
  expect(valueText(true, YES_NO)).toBe('yes');
  expect(valueText([1, 2], YES_NO)).toBe('1, 2');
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

test('a whole-number fraction, like a variable counted up by change-by, shows as the number', () => {
  expect(valueText({ top: 4, bottom: 1 }, YES_NO)).toBe('4');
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
