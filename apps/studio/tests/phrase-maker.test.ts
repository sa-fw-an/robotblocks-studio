import { runHeadless } from '@rbs/engine';
import { isPlainObject, makeFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { splitColumn } from '../../../plugins/phrase-maker/grid';
import type { Grid } from '../../../plugins/phrase-maker/grid';
import { makeSaveStep } from '../../../plugins/phrase-maker/write-blocks';
import { openProject, printedLines, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A start block that calls the action Phrase Maker saves, and a Phrase Maker block beside it.
const PROJECT = {
  format: 1,
  id: 'p_phrase',
  title: 'Phrase',
  created: '2026-10-22T00:00:00Z',
  modified: '2026-10-22T00:00:00Z',
  app: '0.3.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [
    { top: 's1', x: 20, y: 20 },
    { top: 't1', x: 20, y: 200 },
  ],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'c1' } },
    c1: { name: 'logic.do', slots: { name: 'action', inputs: [] } },
    t1: { name: 'phrase-maker.phrase-maker' },
  },
};

const MELODY: Grid = {
  rows: [
    { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    { kind: 'pitch', pitch: { name: 'mi', octave: 4 } },
    { kind: 'drum', drum: 'kick' },
  ],
  columns: [
    { value: makeFraction(1, 4), marked: [0] },
    { value: makeFraction(1, 4), marked: [1, 2] },
    { value: makeFraction(1, 2), marked: [0] },
  ],
  hasLyrics: false,
};

// A melody with words, and a drawing row that moves the turtle on the second note.
const SUNG_AND_DRAWN: Grid = {
  rows: [
    { kind: 'pitch', pitch: { name: 'sol', octave: 4 } },
    { kind: 'drawing', command: 'forward', values: { steps: 100 } },
  ],
  columns: [
    { value: makeFraction(1, 4), marked: [0], lyric: 'twin' },
    { value: makeFraction(1, 4), marked: [0, 1], lyric: 'kle' },
  ],
  hasLyrics: true,
};

async function startWithPhraseMaker(): Promise<TestBase> {
  const base = await startTestBase(['logic', 'music', 'drums', 'tools', 'phrase-maker']);
  openProject(base, JSON.stringify(PROJECT));
  return base;
}

function savePhrase(base: TestBase, grid: Grid = MELODY): void {
  const project = base.program.read();
  base.program.apply(makeSaveStep(project, grid, 'action', { toolBlock: 't1' }));
}

// Each note as [pitches, drums, note value].
function playedNotes(data: PlainValue[]): PlainValue[] {
  return data.map((note) => {
    if (!isPlainObject(note)) return null;
    return [note.pitches ?? null, note.drums ?? null, note.noteValue ?? null];
  });
}

test('the saved phrase plays as the grid shows: each column one note, with its pitches and drums', async () => {
  const base = await startWithPhraseMaker();

  savePhrase(base);
  const result = await runHeadless(base.runParts, { seed: 1 });

  const notes = result.messages.filter((message) => message.name === 'music.notePlayed');
  expect(playedNotes(notes.map((message) => message.data))).toEqual([
    [['sol 4'], [], '1/4'],
    [['mi 4'], ['drums.kick'], '1/4'],
    [['sol 4'], [], '1/2'],
  ]);
});

test('a saved phrase with lyrics and a drawing row runs: it prints the words and draws, with no errors', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'phrase-maker', 'stage', 'turtle']);
  openProject(base, JSON.stringify(PROJECT));

  savePhrase(base, SUNG_AND_DRAWN);
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['twin', 'kle']);
  expect(result.messages.filter((message) => message.name === 'turtle.moved')).toHaveLength(1);
});

test('a 1/4 note split into 5 saves five notes that play in the time of that one 1/4 note', async () => {
  const base = await startWithPhraseMaker();
  const split = splitColumn(MELODY, 0, 5);

  savePhrase(base, split);
  const result = await runHeadless(base.runParts, { seed: 1 });

  const notes = result.messages.filter((message) => message.name === 'music.notePlayed');
  const played = notes.map((message) => message.data).filter(isPlainObject);
  expect(played.slice(0, 5).map((note) => note.noteValue)).toEqual(Array(5).fill('1/20'));
  expect(played[5]?.wholeNotesPlayed).toBe('1/4');
});

test('"Every tool that writes blocks undoes in one step": one undo takes the whole phrase back, one redo brings it again', async () => {
  const base = await startWithPhraseMaker();
  const before = base.program.read();

  savePhrase(base);
  const after = base.program.read();
  base.program.undo();

  expect(base.program.read().blocks).toEqual(before.blocks);
  expect(base.program.read().stacks).toEqual(before.stacks);
  expect(base.program.canUndo()).toBe(false);
  base.program.redo();
  expect(base.program.read().blocks).toEqual(after.blocks);
});
