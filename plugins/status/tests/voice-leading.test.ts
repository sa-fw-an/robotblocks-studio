import { expect, test } from 'vitest';
import { findVoiceLeadingWarnings } from '../voice-leading';
import type { Voice } from '../voice-leading';

// Voices `low` and `high` singing these semitones above C0.
function twoVoices(low: number, high: number): Voice[] {
  return [
    { voice: 'low', semitones: low },
    { voice: 'high', semitones: high },
  ];
}

const C3 = 36;
const D3 = 38;
const G3 = 43;
const C4 = 48;
const D4 = 50;
const E4 = 52;
const G4 = 55;
const A4 = 57;

test.each([
  ['fifths', twoVoices(C3, G3), twoVoices(D3, A4 - 12), 'parallelFifths'],
  ['compound fifths (twelfths)', twoVoices(C3, G4), twoVoices(D3, A4), 'parallelFifths'],
  ['octaves', twoVoices(C3, C4), twoVoices(D3, D4), 'parallelOctaves'],
])('two voices moving up together in %s are parallel', (_name, before, now, warning) => {
  expect(findVoiceLeadingWarnings(before, now)).toEqual([warning]);
});

test.each([
  ['held by two voices that do not move', twoVoices(C3, G3), twoVoices(C3, G3)],
  ['reached in contrary motion', twoVoices(C3, G4), twoVoices(D3, A4 - 12)],
  [
    'with a voice that was not in the chord before',
    twoVoices(C3, G3).slice(0, 1),
    twoVoices(D3, A4 - 12),
  ],
])('a fifth %s is no parallel', (_name, before, now) => {
  expect(findVoiceLeadingWarnings(before, now)).toEqual([]);
});

test('outer voices moving the same way into a fifth, the top one leaping, are hidden fifths', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, E4), twoVoices(D3, A4))).toEqual(['hiddenFifths']);
});

test('outer voices moving the same way into an octave, the top one leaping, are hidden octaves', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G3), twoVoices(D3, D4))).toEqual(['hiddenOctaves']);
});

test('a fifth reached with the top voice moving by step is no hidden fifth', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G4), twoVoices(D3, A4))).toEqual([
    'parallelFifths',
  ]);
  expect(findVoiceLeadingWarnings(twoVoices(C3 - 1, G4), twoVoices(D3, A4))).toEqual([]);
});

test('hidden fifths are checked only between the outer voices', () => {
  const before: Voice[] = [
    { voice: 'bass', semitones: C3 },
    { voice: 'inner', semitones: C4 },
    { voice: 'top', semitones: E4 + 12 },
  ];
  const now: Voice[] = [
    { voice: 'bass', semitones: D3 },
    { voice: 'inner', semitones: A4 },
    { voice: 'top', semitones: E4 + 12 },
  ];

  expect(findVoiceLeadingWarnings(before, now)).toEqual([]);
});

test('each warning is listed once, however many voice pairs make it', () => {
  const before: Voice[] = [
    { voice: 'a', semitones: C3 },
    { voice: 'b', semitones: C4 },
    { voice: 'c', semitones: C4 + 12 },
  ];
  const now: Voice[] = [
    { voice: 'a', semitones: D3 },
    { voice: 'b', semitones: D4 },
    { voice: 'c', semitones: D4 + 12 },
  ];

  expect(findVoiceLeadingWarnings(before, now)).toEqual(['parallelOctaves']);
});
