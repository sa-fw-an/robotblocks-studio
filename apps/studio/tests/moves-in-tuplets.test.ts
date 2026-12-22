import type { Booking } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StageBookings } from '../../../plugins/stage/services';
import { block, projectText } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { openProject, startTestBase } from './test-base';

// A 1/4 note that moves the turtle forward.
function movingNote(steps: number, pitchName: string): TestBlock {
  return block('music.note', { value: '1/4' }, [
    block('music.pitch', { pitch: { name: pitchName, octave: 4 } }),
    block('turtle.forward', { steps }),
  ]);
}

function wholeLineEnds(bookings: readonly Booking[]) {
  return bookings.flatMap(({ name, runTime, data }) => {
    if (name !== 'stage.drawing') return [];
    const drawing = data as StageBookings['stage.drawing']; // The stage records exactly this type under this name.
    if (drawing.kind !== 'line' || drawing.isGrowing === true) return [];
    return [{ at: runTime, y: Math.round(drawing.points.at(-1)?.y ?? 0) }];
  });
}

async function drawInside(holder: TestBlock) {
  const base = await startTestBase(['logic', 'sound', 'music', 'stage', 'turtle']);
  openProject(base, projectText([[block('music.master-tempo', { bpm: 60 }), holder]]));
  const { engine, program } = base.kernel.apiFor('stage');
  const render = await engine.renderHeadless(program.read());
  expect(render.endReason).toBe('finished');
  return wholeLineEnds(render.bookings);
}

test('moves inside the notes of a tuplet are drawn as each note plays, not all at its start', async () => {
  const notes = [movingNote(30, 'do'), movingNote(30, 're'), movingNote(30, 'mi')];

  const lines = await drawInside(block('music.tuplet', { value: '3/4' }, notes));

  expect(lines.map((line) => line.y)).toEqual([30, 60, 90]);
  expect(lines.map((line) => Math.floor(line.at))).toEqual([0, 1, 2]);
});

test('two notes a tie joins into one still draw their moves one after the other', async () => {
  const lines = await drawInside(
    block('music.tie', {}, [movingNote(30, 'do'), movingNote(30, 'do')]),
  );

  expect(lines.map((line) => line.y)).toEqual([30, 60]);
  expect(lines.map((line) => Math.floor(line.at))).toEqual([0, 1]);
});
