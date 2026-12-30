import type { PluginApi } from '@rbs/plugin-api';
import { beforeAll, expect, test } from 'vitest';
import { endOfSong, layOutRows, rulerMarks } from '../../../plugins/song-timeline/layout';
import { lastGap } from '../../../plugins/song-timeline/read-rows';
import type { Box, Row } from '../../../plugins/song-timeline/read-rows';
import {
  addPart,
  copyBox,
  moveBox,
  removeBox,
  repeatBox,
} from '../../../plugins/song-timeline/row-edits';
import type { RowEdit } from '../../../plugins/song-timeline/row-edits';
import type { SongTimes } from '../../../plugins/song-timeline/song-times';
import { PROJECTS, readSong, startTimelineBase } from './song-timeline-base';
import type { TimelineBase } from './song-timeline-base';

// Every example takes many runs, so a slow computer needs longer than the usual limit.
const SLOW_COMPUTER_MILLISECONDS = 300_000;

type Song = { file: string; text: string; times: SongTimes; rows: Row[] };

let timeline: TimelineBase;
const songs: Song[] = [];

// Reading a song plays it, so each project is read once for all the tests here.
beforeAll(async () => {
  timeline = await startTimelineBase();
  for (const { file, text } of PROJECTS) {
    timeline.base.program.open(text);
    songs.push({ file, text, ...(await readSong(timeline.api)) });
  }
}, SLOW_COMPUTER_MILLISECONDS);

function editsOf(api: PluginApi, row: Row): (RowEdit | undefined)[] {
  const project = api.program.read();
  const ofBox = (box: Box, index: number) => [
    moveBox(project, row, box, 0),
    moveBox(project, row, box, index + 2),
    moveBox(project, row, box, lastGap(row)),
    copyBox(project, row, box),
    removeBox(project, row, box),
    ...(box.parts.length === 0 ? [] : [repeatBox(project, row, box, 3)]),
    ...(box.parts.length === 0 ? [] : [repeatBox(project, row, box, 1)]),
  ];
  const added = [0, 1, 99].flatMap((gap) =>
    [true, false].map((isNew) => addPart(project, { row, gap, name: 'zz', isNew })),
  );
  return [...added, ...row.boxes.slice(0, 6).flatMap(ofBox)];
}

// Applying throws on a step that would break the project's links.
function expectUndone({ base, api }: TimelineBase, edit: RowEdit): void {
  const before = structuredClone(api.program.read());
  base.program.apply(edit.step);
  expect(api.program.read().blocks).not.toEqual(before.blocks);
  base.program.undo();
  expect(api.program.read()).toEqual(before);
}

test('every project opens, and each box has its own blocks and place', () => {
  let boxes = 0;

  for (const { file, rows, times } of songs) {
    const spans = layOutRows(rows, times.bars);

    for (const row of rows) {
      const all = [...row.boxes.flatMap((box) => box.blocks), ...row.settings];
      expect([...all].sort(), file).toEqual([...row.chain].sort());
    }
    expect(rulerMarks(times.bars, endOfSong(spans), 10).length, file).toBeLessThan(2000);
    expect(
      spans.flat().every(({ seconds }) => Number.isFinite(seconds)),
      file,
    ).toBe(true);
    boxes += spans.flat().length;
  }

  expect(boxes).toBeGreaterThan(500);
});

test(
  'move, repeat, copy, remove and add give valid blocks in every project, and undo takes each back',
  () => {
    let count = 0;

    for (const { text, rows } of songs) {
      timeline.base.program.open(text);
      for (const edit of rows.slice(0, 4).flatMap((row) => editsOf(timeline.api, row))) {
        if (edit === undefined) continue;
        expectUndone(timeline, edit);
        count += 1;
      }
    }

    expect(count).toBeGreaterThan(2000);
  },
  SLOW_COMPUTER_MILLISECONDS,
);
