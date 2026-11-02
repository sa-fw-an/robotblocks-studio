import { runHeadless } from '@rbs/engine';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { MusicKeyService } from '../../../plugins/music/services';
import { saveNotes } from '../../../plugins/lego-scanner/write-blocks';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A Start block that calls the action the Lego Scanner saves, in G major. The test base loads no
// words, so the action is named by its text key instead of "bricks".
const PROJECT = {
  format: 1,
  id: 'p_lego',
  title: 'Bricks',
  created: '2026-11-02T00:00:00Z',
  modified: '2026-11-02T00:00:00Z',
  app: '0.6.0',
  plugins: [],
  settings: { music: { key: 'G', mode: 'major' } },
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

async function startWithScanner(): Promise<TestBase> {
  const base = await startTestBase(['logic', 'music', 'sound', 'tools', 'lego-scanner']);
  openProject(base, JSON.stringify(PROJECT));
  return base;
}

function saveBricks(base: TestBase): void {
  const api = base.kernel.apiFor('lego-scanner');
  const rows = api.services.get<MusicKeyService>('music.key').scaleNotes(8).toReversed();
  saveNotes(api, NOTES, rows, 4);
}

// Each note as [pitches, note value].
function playedNotes(data: PlainValue[]): PlainValue[] {
  return data.map((note) =>
    isPlainObject(note) ? [note.pitches ?? null, note.noteValue ?? null] : null,
  );
}

test("the saved bricks play in the project's key: the rows run from sol 4 up to sol 5", async () => {
  const base = await startWithScanner();

  saveBricks(base);
  const result = await runHeadless(base.runParts, { seed: 1 });

  const notes = result.messages.filter((message) => message.name === 'music.notePlayed');
  expect(result.errors).toEqual([]);
  expect(playedNotes(notes.map((message) => message.data))).toEqual([
    [['sol 4'], '1/4'],
    [['sol 5'], '1/8'],
    [[], '1/8'],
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
