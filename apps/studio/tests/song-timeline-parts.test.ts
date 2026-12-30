import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { whyNotPart } from '../../../plugins/song-timeline/part-safety';
import type { Row } from '../../../plugins/song-timeline/read-rows';
import { makePart } from '../../../plugins/song-timeline/row-edits';
import { listMouth, readDefinitions } from '../../../plugins/song-timeline/song-blocks';
import { PROJECTS, readSong, renderSong, startTimelineBase } from './song-timeline-base';
import type { TimelineBase } from './song-timeline-base';

// Every example is played twice, so a slow computer needs longer than the usual limit.
const SLOW_COMPUTER_MILLISECONDS = 300_000;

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

// Makes the first pile of blocks of each row a part, where that is allowed, and tells how many it made.
function makeParts({ base, api }: TimelineBase, rows: Row[]): number {
  const definitions = readDefinitions(api.blocks);
  let made = 0;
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
  return made;
}

test(
  'making a pile of blocks in each row a part leaves every booking of every project the same',
  async () => {
    const timeline = await startTimelineBase();
    const { base, api } = timeline;
    let made = 0;

    for (const { file, text } of PROJECTS) {
      base.program.open(text);
      const { rows } = await readSong(api);
      const madeHere = makeParts(timeline, rows);
      // A project with no pile to make a part of has not changed, so there is nothing to compare.
      if (madeHere === 0) continue;
      made += madeHere;
      const changed = await renderSong(api);
      base.program.open(text);

      expectSameSong(changed, await renderSong(api), file);
    }

    expect(made).toBeGreaterThan(80);
  },
  SLOW_COMPUTER_MILLISECONDS,
);
