import type { Booking, HeadlessRender, PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { endOfSong, layOutRows, rulerMarks } from '../../../plugins/song-timeline/layout';
import { whyNotPart } from '../../../plugins/song-timeline/part-safety';
import { lastGap } from '../../../plugins/song-timeline/read-rows';
import type { Box, Row } from '../../../plugins/song-timeline/read-rows';
import {
  addPart,
  copyBox,
  makePart,
  moveBox,
  removeBox,
  repeatBox,
} from '../../../plugins/song-timeline/row-edits';
import type { RowEdit } from '../../../plugins/song-timeline/row-edits';
import { listMouth, readDefinitions } from '../../../plugins/song-timeline/song-blocks';
import { PROJECTS, readSong, renderSong, startTimelineBase } from './song-timeline-base';
import type { TimelineBase } from './song-timeline-base';

// Every example takes many runs, so a slow computer needs longer than the usual limit.
const SLOW_COMPUTER_MILLISECONDS = 300_000;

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

test(
  'every project opens, and each box has its own blocks and place',
  async () => {
    const { base, api } = await startTimelineBase();
    let boxes = 0;

    for (const { file, text } of PROJECTS) {
      base.program.open(text);
      const { rows, times } = await readSong(api);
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
  },
  SLOW_COMPUTER_MILLISECONDS,
);

test(
  'move, repeat, copy, remove and add give valid blocks in every project, and undo takes each back',
  async () => {
    const timeline = await startTimelineBase();
    let count = 0;

    for (const { text } of PROJECTS) {
      timeline.base.program.open(text);
      const { rows } = await readSong(timeline.api);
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

// The engine waits a frame after thousands of blocks that take no time. A part runs one block more,
// so a long drawing may wait a line earlier. A sound never may.
const FRAME_SECONDS = 1 / 60 + 1e-9;

function isSameBooking(now: Booking | undefined, before: Booking): boolean {
  if (now?.name !== before.name) return false;
  const slack = before.name.startsWith('sound.') ? 0 : FRAME_SECONDS;
  if (Math.abs(now.runTime - before.runTime) > slack) return false;
  return JSON.stringify(now.data) === JSON.stringify(before.data);
}

// A render cut at its number of blocks ends one block earlier with the part in it.
function expectSameSong(now: HeadlessRender, before: HeadlessRender, file: string): void {
  const isCut = before.endReason === 'blockLimit';
  const heard = before.bookings.slice(0, isCut ? now.bookings.length : undefined);
  expect(now.endReason, file).toBe(before.endReason);
  expect(
    heard.findIndex((booking, index) => !isSameBooking(now.bookings[index], booking)),
    file,
  ).toBe(-1);
  expect(now.bookings.length, file).toBeGreaterThan(before.bookings.length * 0.99 - 1);
  if (!isCut) expect(now.bookings, file).toHaveLength(before.bookings.length);
}

test(
  'making every pile of blocks a part leaves every booking of every project the same',
  async () => {
    const { base, api } = await startTimelineBase();
    let made = 0;

    for (const { file, text } of PROJECTS) {
      base.program.open(text);
      const before = await renderSong(api);
      const { rows } = await readSong(api);
      const definitions = readDefinitions(api.blocks);
      for (const row of rows) {
        const project = api.program.read();
        const box = row.boxes.find(
          (each) => each.parts.length === 0 && whyNotPart(project, definitions, each) === undefined,
        );
        if (box === undefined) continue;
        const now = { ...row, chain: listMouth(project, row.mouth) };
        base.program.apply(makePart(project, now, box, `made ${String(made)}`).step);
        made += 1;
      }

      expectSameSong(await renderSong(api), before, file);
    }

    expect(made).toBeGreaterThan(80);
  },
  SLOW_COMPUTER_MILLISECONDS,
);
