import { formatTrace } from '@rbs/engine';
import { expect, test } from 'vitest';
import {
  makeFakeSprites,
  makeFakeStage,
  OFF_STAGE_POINTER,
} from '../../../plugins/turtle/tests/fake-stage';
import type { FakeStage } from '../../../plugins/turtle/tests/fake-stage';
import { catalog } from '../src/catalog';
import { musicMessages, runMusicProject } from './music-base';
import { makeTestPlugin, readTestFile } from './test-base';

// Three voices, each singing the 14 notes of the round's first half.
const NOTES_IN_ROUND = 3 * 14;
// The real stage's edges, so no voice's lines fall off it.
const STAGE_EDGES = { left: -600, right: 600, top: 450, bottom: -450 };

// The real turtle plugin, drawing on a fake stage that records each booking and its time.
async function runRound(stage: FakeStage) {
  const turtle = catalog.filter((entry) => entry.info.name === 'turtle');
  const fakeStage = makeTestPlugin('stage', [], {
    start(api) {
      api.services.provide('stage', stage);
      api.services.provide('stage.sprites', makeFakeSprites(stage));
      api.services.provide('stage.pointer', OFF_STAGE_POINTER);
      api.services.provide('stage.viewMenu', { offerSwitch: () => undefined });
    },
  });
  return runMusicProject('frere-jacques-round.json', [fakeStage, ...turtle]);
}

function lineTimes(stage: FakeStage): number[] {
  return stage.bookings.flatMap((booking) =>
    booking.kind === 'draw' && booking.drawing.kind === 'line' ? [booking.at] : [],
  );
}

test('golden song: a three-voice round where every voice is a turtle matches its trace', async () => {
  const result = await runRound(makeFakeStage(STAGE_EDGES));

  expect(result.errors).toEqual([]);
  expect(formatTrace(musicMessages(result.messages))).toBe(
    readTestFile('frere-jacques-round.trace').trimEnd(),
  );
});

test('Drawing and notes line up (visual and sound bookings share the same times).', async () => {
  const stage = makeFakeStage(STAGE_EDGES);

  const { bookings } = await runRound(stage);

  // Each line inside a note starts as the note starts, and grows in pieces across it.
  const noteTimes = bookings.notes.map((booking) => booking.at);
  const lines = lineTimes(stage);
  expect(noteTimes).toHaveLength(NOTES_IN_ROUND);
  expect(lines).toEqual(expect.arrayContaining(noteTimes));
  expect(lines.length).toBeGreaterThan(noteTimes.length);
});

test('a headless render sends turtle.moved for each move, with its block and numbers', async () => {
  const result = await runRound(makeFakeStage(STAGE_EDGES));

  const moved = result.messages.filter((message) => message.name === 'turtle.moved');
  expect(moved.map((message) => message.data)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ thread: 1, block: 'forward1', kind: 'forward', amount: 50 }),
      expect.objectContaining({ thread: 1, block: 'right1', kind: 'right', amount: 25 }),
    ]),
  );
});
