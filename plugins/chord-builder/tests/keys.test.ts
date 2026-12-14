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

test('in F major, IV is spelled with B flat', () => {
  expect(spell({ tonic: 'F', mode: 'major' }, 'IV')).toEqual(['Bb4', 'D5', 'F5']);
});

test('in B major, vii° is A sharp, C sharp, E', () => {
  expect(spell({ tonic: 'B', mode: 'major' }, 'vii°')).toEqual(['A#5', 'C#6', 'E6']);
});

test('in A minor, V raises G to G sharp, but VII keeps G', () => {
  expect(spell({ tonic: 'A', mode: 'minor' }, 'V')).toEqual(['E5', 'G#5', 'B5']);
  expect(spell({ tonic: 'A', mode: 'minor' }, 'VII')).toEqual(['G5', 'B5', 'D6']);
});

test('in G sharp minor, V7 spells the leading tone as F double sharp', () => {
  expect(spell({ tonic: 'G#', mode: 'minor' }, 'V7')).toEqual(['D#5', 'F##5', 'A#5', 'C#6']);
});

test('in F sharp minor, vii° is E sharp, G sharp, B', () => {
  expect(spell({ tonic: 'F#', mode: 'minor' }, 'vii°')).toEqual(['E#5', 'G#5', 'B5']);
});

test('in E flat minor, V raises D flat to D natural', () => {
  expect(spell({ tonic: 'Eb', mode: 'minor' }, 'V')).toEqual(['Bb4', 'D5', 'F5']);
});

test('in B flat minor, VI is G flat, B flat, D flat', () => {
  expect(spell({ tonic: 'Bb', mode: 'minor' }, 'VI')).toEqual(['Gb5', 'Bb5', 'Db6']);
});

test('in D minor, i is D, F, A', () => {
  expect(spell({ tonic: 'D', mode: 'minor' }, 'i')).toEqual(['D4', 'F4', 'A4']);
});

test('C flat major is offered, and its tonic is C flat 4, which sounds as B3', () => {
  expect(isKey('Cb', 'major')).toBe(true);
  expect(tonicSemitones('Cb')).toBe(47);
});

test('in C flat major, IV is F flat, A flat, C flat', () => {
  expect(spell({ tonic: 'Cb', mode: 'major' }, 'IV')).toEqual(['Fb4', 'Ab4', 'Cb5']);
});

test('in D dorian, IV is G, B, D with no sharp or flat', () => {
  expect(spell({ tonic: 'D', mode: 'dorian' }, 'IV')).toEqual(['G4', 'B4', 'D5']);
});

test('the modes are offered on every tonic set-key can name, so E sharp phrygian is not', () => {
  expect(isKey('F#', 'mixolydian')).toBe(true);
  expect(isKey('E#', 'phrygian')).toBe(false);
});
