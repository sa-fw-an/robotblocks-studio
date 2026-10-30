import { expect, test } from 'vitest';
import type { GridRow } from '../../../plugins/phrase-maker/grid';
import { readSetup } from '../../../plugins/phrase-maker/read-setup';
import { makeRowsStep } from '../../../plugins/phrase-maker/write-rows';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A Phrase Maker block holding sol 4, a rhythm of two 1/4 notes, then mi 4 and a snare.
const PROJECT = {
  format: 1,
  id: 'p_rows',
  title: 'Rows',
  created: '2026-10-30T00:00:00Z',
  modified: '2026-10-30T00:00:00Z',
  app: '0.5.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 't1', x: 20, y: 20 }],
  blocks: {
    t1: { name: 'phrase-maker.phrase-maker', inside: { do: 'b1' } },
    b1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } }, next: 'b2' },
    b2: { name: 'music.rhythm', slots: { count: 2, value: '1/4' }, next: 'b3' },
    b3: { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } }, next: 'b4' },
    b4: { name: 'drums.play-drum', slots: { drum: 'snare' } },
  },
};

const PLUGINS = { hasDrums: true, hasTurtle: false };
const SOL: GridRow = { kind: 'pitch', pitch: { name: 'sol', octave: 4 } };
const MI: GridRow = { kind: 'pitch', pitch: { name: 'mi', octave: 4 } };
const DO: GridRow = { kind: 'pitch', pitch: { name: 'do', octave: 5 } };
const SNARE: GridRow = { kind: 'drum', drum: 'snare' };

async function startWithRows(): Promise<TestBase> {
  const base = await startTestBase(['logic', 'music', 'drums', 'tools', 'phrase-maker']);
  openProject(base, JSON.stringify(PROJECT));
  return base;
}

function writeRows(base: TestBase, rows: GridRow[]): void {
  const edit = { toolBlock: 't1', plugins: PLUGINS, label: 'phrase-maker.steps.addRow' };
  const step = makeRowsStep(base.program.read(), rows, edit);
  base.program.apply(step);
}

function shownRows(base: TestBase): GridRow[] {
  return readSetup(base.program.read(), 't1', PLUGINS).rows;
}

// Each case is the rows after one tool action: add, change, change kind, remove and sort.
const ROW_EDITS: [string, GridRow[]][] = [
  ['adding a row', [SOL, MI, DO, SNARE]],
  ["changing a row's pitch", [SOL, DO, SNARE]],
  ['changing a pitch row into a drum row', [SNARE, MI, SNARE]],
  ['removing a row', [SOL, SNARE]],
  ['sorting the rows into a new order', [MI, SOL, SNARE]],
];

for (const [edit, rows] of ROW_EDITS) {
  test(`${edit} writes the rows into the tool block's mouth, so reopening shows them`, async () => {
    const base = await startWithRows();

    writeRows(base, rows);

    expect(shownRows(base)).toEqual(rows);
    expect(base.errors).toEqual([]);
  });

  test(`${edit} undoes in one step, and the rhythm keeps the same columns`, async () => {
    const base = await startWithRows();
    const before = base.program.read();

    writeRows(base, rows);
    expect(readSetup(base.program.read(), 't1', PLUGINS).columns).toHaveLength(2);
    base.program.undo();

    expect(base.program.read().blocks).toEqual(before.blocks);
    expect(base.program.canUndo()).toBe(false);
  });
}

test('with no row blocks in the mouth, the first row edit writes every row at its top', async () => {
  const base = await startWithRows();
  writeRows(base, []);

  writeRows(base, [DO, MI]);

  const project = base.program.read();
  const first = project.blocks.t1?.inside?.do;
  expect(first === undefined ? undefined : project.blocks[first]?.name).toBe('music.pitch');
  expect(shownRows(base)).toEqual([DO, MI]);
});
