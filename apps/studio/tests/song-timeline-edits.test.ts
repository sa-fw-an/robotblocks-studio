import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { whyNotPart } from '../../../plugins/song-timeline/part-safety';
import { lastGap } from '../../../plugins/song-timeline/read-rows';
import type { Row } from '../../../plugins/song-timeline/read-rows';
import {
  addPart,
  makePart,
  moveBox,
  settingsAbove,
} from '../../../plugins/song-timeline/row-edits';
import { listMouth, readDefinitions } from '../../../plugins/song-timeline/song-blocks';
import { readSong, startTimelineBase } from './song-timeline-base';

type Blocks = Record<string, ProjectBlock>;

const VERSE: Blocks = {
  a1: { name: 'logic.action', slots: { name: 'verse' }, inside: { do: 'an' } },
  an: { name: 'music.note', inside: { do: 'ap' } },
  ap: { name: 'music.pitch' },
};
const doVerse = (next?: string): ProjectBlock => ({
  ...{ name: 'logic.do', slots: { name: 'verse' } },
  ...(next === undefined ? {} : { next }),
});

// Opens a Start with this chain of blocks and gives its row.
async function openRow(blocks: Blocks, first: string) {
  const timeline = await startTimelineBase();
  const start: ProjectBlock = { name: 'logic.start', inside: { do: first } };
  const all: Blocks = { s1: start, ...blocks, ...VERSE };
  const file = {
    ...{ format: 1, id: 'p_row', title: '', app: '0.16.2', plugins: [], settings: {} },
    ...{ created: '', modified: '', pluginData: {}, assets: [], blocks: all },
    stacks: ['s1', 'a1'].map((top, index) => ({ top, x: index * 300, y: 0 })),
  };
  expect(timeline.base.program.open(JSON.stringify(file))).toEqual([]);
  const { rows, times } = await readSong(timeline.api);
  const [row] = rows;
  if (row === undefined) throw new Error('The Start has no row');
  const chainNow = () => listMouth(timeline.api.program.read(), row.mouth);
  return { ...timeline, row, times, chainNow, project: timeline.api.program.read() };
}

function boxAt(row: Row, index: number) {
  const box = row.boxes[index];
  if (box === undefined) throw new Error(`The row has no box ${String(index)}`);
  return box;
}

const FAST = { name: 'music.set-tempo' };

test('a moved box goes past a setting, which stays where it is', async () => {
  const { base, row, project, chainNow } = await openRow(
    { d1: doVerse('t1'), t1: { ...FAST, next: 'd2' }, d2: doVerse() },
    'd1',
  );

  const edit = moveBox(project, row, boxAt(row, 1), 0);
  if (edit !== undefined) base.program.apply(edit.step);

  expect(chainNow()).toEqual(['d2', 'd1', 't1']);
  expect(settingsAbove(row, boxAt(row, 1))).toBe(1);
  expect(settingsAbove(row, boxAt(row, 0))).toBe(0);
});

test('a box moved in front of another lands after the settings above that one', async () => {
  const { base, row, project, chainNow } = await openRow(
    { d1: doVerse('t1'), t1: { ...FAST, next: 'd2' }, d2: doVerse('d3'), d3: doVerse() },
    'd1',
  );

  const edit = moveBox(project, row, boxAt(row, 2), 1);
  if (edit !== undefined) base.program.apply(edit.step);

  expect(chainNow()).toEqual(['d1', 't1', 'd3', 'd2']);
});

test('nothing goes after forever, and forever itself stays', async () => {
  const { base, row, project, chainNow } = await openRow(
    {
      d1: doVerse('d2'),
      d2: doVerse('f1'),
      f1: { name: 'logic.forever', inside: { do: 'f2' } },
      f2: doVerse(),
    },
    'd1',
  );

  expect(row.boxes.map(({ length }) => length === 'cut')).toEqual([false, false, true]);
  expect(lastGap(row)).toBe(2);
  expect(moveBox(project, row, boxAt(row, 2), 0)).toBeUndefined();
  expect(moveBox(project, row, boxAt(row, 0), 3)).toBeUndefined();
  base.program.apply(addPart(project, { row, gap: 9, name: 'verse', isNew: false }).step);
  expect(chainNow().at(-1)).toBe('f1');
});

test('a part added at the end of a row goes before a stop block', async () => {
  const { base, row, project, chainNow } = await openRow(
    { d1: doVerse('x1'), x1: { name: 'logic.stop' } },
    'd1',
  );

  base.program.apply(addPart(project, { row, gap: 9, name: 'verse', isNew: true }).step);

  expect(chainNow()).toHaveLength(3);
  expect(chainNow().at(-1)).toBe('x1');
});

test('the parts inside a block that holds the whole song are the row', async () => {
  const { row } = await openRow(
    {
      i1: { name: 'music.set-instrument', inside: { do: 'd1' } },
      d1: doVerse('d2'),
      d2: doVerse(),
    },
    'i1',
  );

  expect(row.mouth).toEqual({ block: 'i1', mouth: 'do' });
  expect(row.boxes.map(({ parts }) => parts)).toEqual([['verse'], ['verse']]);
});

test('a loop that plays twice is one box, not the parts inside it', async () => {
  const { row, times } = await openRow(
    {
      r1: { name: 'logic.repeat', slots: { times: 2.9 }, inside: { do: 'd1' } },
      d1: doVerse('n1'),
      n1: { name: 'music.note', inside: { do: 'p1' } },
      p1: { name: 'music.pitch' },
    },
    'r1',
  );

  expect(row.boxes.map(({ parts, times: count }) => [parts, count])).toEqual([[[], 1]]);
  expect(times.lengths.get('r1')).toBeCloseTo(8 / 3);
});

const REFUSED: [string, Blocks][] = [
  ['returns', { b1: { name: 'logic.return' } }],
  ['stops', { b1: { name: 'logic.stop' } }],
  [
    'input',
    { b1: { name: 'logic.print', slots: { value: { block: 'v1' } } }, v1: { name: 'logic.input' } },
  ],
  ['pickup', { b1: { name: 'music.pickup' } }],
];

test.each(REFUSED)('blocks are not made a part when it %s', async (refusal, blocks) => {
  const { api, row, project } = await openRow(
    {
      n1: { name: 'music.note', inside: { do: 'p1' }, next: 'b1' },
      p1: { name: 'music.pitch' },
      ...blocks,
    },
    'n1',
  );
  // The block may take no time, so the box is made to hold all the row's blocks.
  const box = { ...boxAt(row, 0), blocks: row.chain };

  expect(whyNotPart(project, readDefinitions(api.blocks), box)).toBe(refusal);
});

test('a stop inside a loop of the same blocks is no reason to refuse', async () => {
  const { api, row, project } = await openRow(
    {
      r1: { name: 'logic.forever', inside: { do: 'n1' } },
      n1: { name: 'music.note', inside: { do: 'p1' }, next: 'x1' },
      p1: { name: 'music.pitch' },
      x1: { name: 'logic.stop' },
    },
    'r1',
  );

  expect(whyNotPart(project, readDefinitions(api.blocks), boxAt(row, 0))).toBeUndefined();
});

test('a new part of several blocks holds them in order, right of every other stack', async () => {
  const { base, row, project } = await openRow(
    {
      n1: { name: 'music.note', inside: { do: 'p1' }, next: 't1' },
      p1: { name: 'music.pitch' },
      t1: { ...FAST, next: 'n2' },
      n2: { name: 'music.note', inside: { do: 'p2' }, next: 'd1' },
      p2: { name: 'music.pitch' },
      d1: doVerse(),
    },
    'n1',
  );

  base.program.apply(makePart(project, row, boxAt(row, 0), 'bridge').step);

  const now = base.program.read();
  const top = now.stacks.at(-1);
  expect(listMouth(now, { block: top?.top ?? '', mouth: 'do' })).toEqual(['n1', 't1', 'n2']);
  expect(top?.x).toBeGreaterThan(300);
});
