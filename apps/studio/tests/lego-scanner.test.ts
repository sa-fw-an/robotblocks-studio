import { runHeadless } from '@rbs/engine';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { MusicKeyService } from '../../../plugins/music/services';
import { saveNotes } from '../../../plugins/lego-scanner/write-blocks';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A Start block that calls the action the Lego Scanner saves; the key, G major, is set as it opens.
// The test base loads no words, so the action is named by its text key instead of "bricks".
const PROJECT = {
  format: 1,
  id: 'p_lego',
  title: 'Bricks',
  created: '2026-11-02T00:00:00Z',
  modified: '2026-11-02T00:00:00Z',
  app: '0.6.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'c1' } },
    c1: { name: 'logic.do', slots: { name: 'lego-scanner.actionName', inputs: [] } },
  },
};

// Two notes in the grid: the tonic for two columns, then the top row for one; four columns in all.
const NOTES = [
  { row: 7, start: 0, length: 2 },
  { row: 0, start: 2, length: 1 },
];

async function startWithScanner(isMovableDo = false, optional: string[] = []): Promise<TestBase> {
  const needs = ['logic', 'music', 'sound', 'tools'];
  const base = await startTestBase([...needs, ...optional, 'lego-scanner']);
  const settings = { music: { key: 'G', mode: 'major', 'movable-do': isMovableDo } };
  openProject(base, JSON.stringify({ ...PROJECT, settings }));
  return base;
}

function saveBricks(base: TestBase): void {
  const api = base.kernel.apiFor('lego-scanner');
  const rows = api.services.get<MusicKeyService>('music.key').scaleNotes(8).toReversed();
  saveNotes(api, { notes: NOTES, columnCount: 4 }, rows, undefined);
}

// Each note as [pitches, note value].
function playedNotes(data: PlainValue[]): PlainValue[] {
  return data.map((note) =>
    isPlainObject(note) ? [note.pitches ?? null, note.noteValue ?? null] : null,
  );
}

// The bricks the scanner saved, played: each note as [pitches, note value].
async function playBricks(base: TestBase): Promise<PlainValue[]> {
  saveBricks(base);
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  const notes = result.messages.filter((message) => message.name === 'music.notePlayed');
  return playedNotes(notes.map((message) => message.data));
}

test("the saved bricks play in the project's key, in letters: the rows run from G4 up to G5", async () => {
  const base = await startWithScanner();

  expect(await playBricks(base)).toEqual([
    [['G 4'], '1/4'],
    [['G 5'], '1/8'],
    [[], '1/8'],
  ]);
});

test('with movable do on, the saved bricks still play the rows the scanner previewed', async () => {
  const base = await startWithScanner(true);

  expect(await playBricks(base)).toEqual([
    [['G 4'], '1/4'],
    [['G 5'], '1/8'],
    [[], '1/8'],
  ]);
});

test('a kick brick under a held note is hit where it starts, once', async () => {
  const base = await startWithScanner(false, ['drums']);
  const bricks = [
    { row: 0, start: 0, length: 4 },
    { row: 1, start: 2, length: 2 },
  ];
  const rows = [{ name: 'sol', octave: 4 }, { drum: 'kick' }];
  saveNotes(base.kernel.apiFor('lego-scanner'), { notes: bricks, columnCount: 4 }, rows, undefined);

  const { messages } = await runHeadless(base.runParts, { seed: 1 });

  const notes = messages.filter((message) => message.name === 'music.notePlayed');
  expect(notes.map((note) => note.data)).toMatchObject([
    { pitches: ['G 4'], noteValue: '1/4', drums: [] },
    { pitches: ['G 4'], noteValue: '1/4', drums: ['drums.kick'] },
  ]);
});

test('"Every tool that writes blocks undoes in one step": one undo takes the bricks action back', async () => {
  const base = await startWithScanner();
  const before = base.program.read();

  saveBricks(base);
  base.program.undo();

  expect(base.program.read().blocks).toEqual(before.blocks);
  expect(base.program.canUndo()).toBe(false);
});
