import { expect, test } from 'vitest';
import { listModes } from '../modes';
import english from '../text/en.json' with { type: 'json' };
import { makeWordsService } from '../words-service';
import { makeFakeApi } from './fake-api';

const B_FLAT_4 = { name: 'Bb', octave: 4 };

test('a spelled pitch shows in the pitch-names setting: ti♭ in solfège, B♭ in letters', () => {
  const solfege = makeFakeApi({ settings: { 'pitch-names': 'solfege' } });
  const letters = makeFakeApi({ settings: { 'pitch-names': 'letters' } });

  expect(makeWordsService(solfege.api).pitchWords(B_FLAT_4)).toBe('ti♭ 4');
  expect(makeWordsService(letters.api).pitchWords(B_FLAT_4)).toBe('B♭ 4');
});

test('every mode has the words set-key shows for it', () => {
  const service = makeWordsService(makeFakeApi().api);
  const words = english['set-key'].options;

  const keys = listModes().map(({ name }) => service.modeWords(name));

  expect(keys).toContain('set-key.options.harmonic-minor');
  expect(Object.keys(words).map((name) => `set-key.options.${name}`)).toEqual(
    expect.arrayContaining(keys),
  );
});
