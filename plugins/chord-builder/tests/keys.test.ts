import { expect, test } from 'vitest';
import { chordNotes } from '../chords';
import type { ChordName } from '../chords';
import { isKey, spellNote, tonicSemitones } from '../keys';
import type { Key } from '../keys';

// Each pitch as letters and octave, like `F##5`, to read a whole chord at a glance.
function spell(key: Key, chord: ChordName): string[] {
  return chordNotes(key.mode, chord).map((note) => {
    const pitch = spellNote(key, note);
    return `${pitch.name}${String(pitch.octave)}`;
  });
}

test('the tonic is in octave 4', () => {
  expect(tonicSemitones('C')).toBe(48);
  expect(tonicSemitones('F#')).toBe(54);
  expect(tonicSemitones('Bb')).toBe(58);
});

test.each<[Key['tonic'], Key['mode'], ChordName, string[]]>([
  ['F', 'major', 'IV', ['Bb4', 'D5', 'F5']],
  ['B', 'major', 'vii°', ['A#5', 'C#6', 'E6']],
  // V in minor raises the seventh note, and VII keeps it.
  ['A', 'minor', 'V', ['E5', 'G#5', 'B5']],
  ['A', 'minor', 'VII', ['G5', 'B5', 'D6']],
  ['G#', 'minor', 'V7', ['D#5', 'F##5', 'A#5', 'C#6']],
  ['F#', 'minor', 'vii°', ['E#5', 'G#5', 'B5']],
  ['Eb', 'minor', 'V', ['Bb4', 'D5', 'F5']],
  ['Bb', 'minor', 'VI', ['Gb5', 'Bb5', 'Db6']],
  ['D', 'minor', 'i', ['D4', 'F4', 'A4']],
  ['Cb', 'major', 'IV', ['Fb4', 'Ab4', 'Cb5']],
  ['D', 'dorian', 'IV', ['G4', 'B4', 'D5']],
])('in %s %s, %s is spelled %j', (tonic, mode, chord, spelled) => {
  expect(spell({ tonic, mode }, chord)).toEqual(spelled);
});

test('C flat major is offered, and its tonic is C flat 4, which sounds as B3', () => {
  expect(isKey('Cb', 'major')).toBe(true);
  expect(tonicSemitones('Cb')).toBe(47);
});

test('the modes are offered on every tonic set-key can name, so E sharp phrygian is not', () => {
  expect(isKey('F#', 'mixolydian')).toBe(true);
  expect(isKey('E#', 'phrygian')).toBe(false);
});
