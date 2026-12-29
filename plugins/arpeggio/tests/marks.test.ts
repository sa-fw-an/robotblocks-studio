import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { FoundBlock } from '../../tools/services';
import { readColumnCount, readSetupNotes } from '../arpeggio-setup';
import { listSounds, shiftMarks, toggleMark } from '../marks';
import { PITCHES } from './pitches-stand-in';

const NOTE_OF_SOL: FoundBlock[] = [
  { id: 'n1', block: { name: 'music.note', slots: { value: '1/8' } } },
  { id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } } },
];

function projectWithColumns(columns: number): Project {
  return { ...EMPTY_PROJECT, blocks: { tool1: { name: 'arpeggio.arpeggio', slots: { columns } } } };
}

test('each note inside, with its first pitch, is a note the grid plays; do 4 at 1/16 when none', () => {
  expect(readSetupNotes(NOTE_OF_SOL, PITCHES)).toEqual([
    { value: '1/8', pitch: { name: 'sol', octave: 4 }, hz: PITCHES.hertzOfSemitones(55) },
  ]);
  expect(readSetupNotes([], PITCHES)).toEqual([
    { value: '1/16', pitch: { name: 'do', octave: 4 }, hz: PITCHES.hertzOfSemitones(48) },
  ]);
});

test('a whole note, saved as the number 1, keeps its length', () => {
  const wholeNote: FoundBlock[] = [
    { id: 'n1', block: { name: 'music.note', slots: { value: 1 } } },
    ...NOTE_OF_SOL.slice(1),
  ];
  const notes = readSetupNotes(wholeNote, PITCHES);

  expect(notes[0]).toMatchObject({ value: 1, pitch: { name: 'sol', octave: 4 } });
  expect(listSounds(notes, [0])[0]?.wholeNotes).toBe(1);
});

test('a note whose name music cannot read has no frequency, so it plays as a rest', () => {
  const noteOfZz: FoundBlock[] = [
    { id: 'n1', block: { name: 'music.note', slots: { value: '1/8' } } },
    { id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name: 'zz', octave: 4 } } } },
  ];
  const [note] = readSetupNotes(noteOfZz, PITCHES);

  expect(note?.hz).toBeUndefined();
});

test('the grid has the block’s 2 to 20 steps, else 4', () => {
  expect(readColumnCount(projectWithColumns(8), 'tool1')).toBe(8);
  expect(readColumnCount(projectWithColumns(30), 'tool1')).toBe(4);
  expect(readColumnCount(projectWithColumns(8), undefined)).toBe(4);
});

test('a step holds one mark: marking another row moves it, marking the same row clears it', () => {
  const marks = toggleMark([undefined, undefined], 0, 4);

  expect(toggleMark(marks, 0, 7)).toEqual([7, undefined]);
  expect(toggleMark(marks, 0, 4)).toEqual([undefined, undefined]);
});

test('moving up a row wraps the octave round to 0', () => {
  expect(shiftMarks([12, 4, undefined], 1)).toEqual([0, 5, undefined]);
  expect(shiftMarks([0], -1)).toEqual([12]);
});

test('Play plays each note once per step: at the step’s mark, or a rest of its length', () => {
  const la = { value: '1/4', pitch: { name: 'la', octave: 4 }, hz: 440 };
  const sounds = listSounds([la], [12, undefined]);

  expect(sounds).toEqual([
    { hz: 880, wholeNotes: 0.25 },
    { hz: undefined, wholeNotes: 0.25 },
  ]);
});
