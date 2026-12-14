import { expect, test } from 'vitest';
import { makeWordsService } from '../words-service';
import { makeFakeApi } from './fake-api';

const B_FLAT_4 = { name: 'Bb', octave: 4 };

test('a spelled pitch shows in the pitch-names setting: ti♭ in solfège, B♭ in letters', () => {
  const solfege = makeFakeApi({ settings: { 'pitch-names': 'solfege' } });
  const letters = makeFakeApi({ settings: { 'pitch-names': 'letters' } });

  expect(makeWordsService(solfege.api).pitchWords(B_FLAT_4)).toBe('ti♭ 4');
  expect(makeWordsService(letters.api).pitchWords(B_FLAT_4)).toBe('B♭ 4');
});
