import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { hertzAbove } from '../arpeggio-pitch';
import { readColumnCount, readSetupNotes } from '../arpeggio-setup';
import { listSounds, shiftMarks, toggleMark } from '../marks';

const NOTE_OF_SOL: FoundBlock[] = [
  { id: 'n1', block: { name: 'music.note', slots: { value: '1/8' } } },
  { id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } } },
];

function projectWithColumns(columns: number): Project {
  return {
    format: 1,
    id: 'p1',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [],
    blocks: { tool1: { name: 'arpeggio.arpeggio', slots: { columns } } },
  };
}

test('each note inside, with its first pitch, is a note the grid plays; do 4 at 1/16 when none', () => {
  expect(readSetupNotes(NOTE_OF_SOL)).toEqual([
    { value: '1/8', pitch: { name: 'sol', octave: 4 } },
  ]);
  expect(readSetupNotes([])).toEqual([{ value: '1/16', pitch: { name: 'do', octave: 4 } }]);
});

test('the grid has the block’s 2 to 20 steps, else 4, as in v3', () => {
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
  const sounds = listSounds([{ value: '1/4', pitch: { name: 'la', octave: 4 } }], [12, undefined]);

  expect(sounds).toEqual([
    { hz: 880, wholeNotes: 0.25 },
    { hz: undefined, wholeNotes: 0.25 },
  ]);
});

test('pitch names in solfège or letters, with sharps and flats, give their frequency', () => {
  expect(hertzAbove({ name: 'A', octave: 4 }, 0)).toBe(440);
  expect(hertzAbove({ name: 'sol#', octave: 4 }, 1)).toBeCloseTo(440);
  expect(hertzAbove({ name: 'Bb', octave: 4 }, -1)).toBeCloseTo(440);
  expect(hertzAbove({ name: 'zz', octave: 4 }, 0)).toBeUndefined();
});
