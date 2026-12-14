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

test('two voices moving up from one fifth to another are parallel fifths', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G3), twoVoices(D3, A4 - 12))).toEqual([
    'parallelFifths',
  ]);
});

test('a compound fifth (a twelfth) counts as a fifth', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G4), twoVoices(D3, A4))).toEqual([
    'parallelFifths',
  ]);
});

test('two voices moving from one octave to another are parallel octaves', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, C4), twoVoices(D3, D4))).toEqual([
    'parallelOctaves',
  ]);
});

test('a fifth held by two voices that do not move is no parallel', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G3), twoVoices(C3, G3))).toEqual([]);
});

test('fifths reached in contrary motion are not parallel fifths', () => {
  expect(findVoiceLeadingWarnings(twoVoices(C3, G4), twoVoices(D3, A4 - 12))).toEqual([]);
});

test('a voice that was not in the chord before is no part of a parallel', () => {
  const before: Voice[] = [{ voice: 'low', semitones: C3 }];

  expect(findVoiceLeadingWarnings(before, twoVoices(D3, A4 - 12))).toEqual([]);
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
