import { runHeadless } from '@rbs/engine';
import { isPlainObject, makeFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Ruler } from '../../../plugins/rhythm-maker/rulers';
import { makeDrumMachineStep, placeFor } from '../../../plugins/rhythm-maker/write-blocks';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A start block that calls the snare's action, and a Rhythm Maker block beside it.
const PROJECT = {
  format: 1,
  id: 'p_rhythm',
  title: 'Rhythm',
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
    c1: { name: 'logic.do', slots: { name: 'snare action', inputs: [] } },
    t1: { name: 'rhythm-maker.rhythm-maker' },
  },
};

const QUARTER = makeFraction(1, 4);
const RULERS: Ruler[] = [
  {
    sound: 'drums.snare',
    cells: [
      { value: QUARTER, isRest: false },
      { value: QUARTER, isRest: false },
      { value: makeFraction(1, 2), isRest: true },
    ],
  },
  { sound: 'drums.kick', cells: [{ value: makeFraction(1, 1), isRest: false }] },
];
const WORDS = { rhythm: 'rhythm', drumAction: '{drum} action' };

async function startWithRhythmMaker(): Promise<TestBase> {
  const base = await startTestBase(['logic', 'music', 'drums', 'tools', 'rhythm-maker']);
  openProject(base, JSON.stringify(PROJECT));
  return base;
}

function saveDrumMachine(base: TestBase): void {
  const project = base.program.read();
  base.program.apply(makeDrumMachineStep(project, RULERS, WORDS, placeFor(project, 't1')));
}

// Each note as [drums, note value].
function playedNotes(data: PlainValue[]): PlainValue[] {
  return data.map((note) =>
    isPlainObject(note) ? [note.drums ?? null, note.noteValue ?? null] : null,
  );
}

test('the saved drum machine plays the ruler: two 1/4 snare hits, then a 1/2 rest', async () => {
  const base = await startWithRhythmMaker();

  saveDrumMachine(base);
  const result = await runHeadless(base.runParts, { seed: 1 });

  const notes = result.messages.filter((message) => message.name === 'music.notePlayed');
  expect(playedNotes(notes.map((message) => message.data))).toEqual([
    [['drums.snare'], '1/4'],
    [['drums.snare'], '1/4'],
    [[], '1/2'],
  ]);
});

test('"Every tool that writes blocks undoes in one step": one undo takes every drum action back', async () => {
  const base = await startWithRhythmMaker();
  const before = base.program.read();

  saveDrumMachine(base);
  base.program.undo();

  expect(base.program.read().blocks).toEqual(before.blocks);
  expect(base.program.read().stacks).toEqual(before.stacks);
  expect(base.program.canUndo()).toBe(false);
});
