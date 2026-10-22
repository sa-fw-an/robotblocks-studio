import { formatTrace } from '@rbs/engine';
import { expect, test } from 'vitest';
import { makeFakeStage } from '../../../plugins/turtle/tests/fake-stage';
import type { FakeStage } from '../../../plugins/turtle/tests/fake-stage';
import { catalog } from '../src/catalog';
import { musicMessages, runMusicProject } from './music-base';
import { makeTestPlugin, readTestFile } from './test-base';

// Three voices, each singing the 14 notes of the round's first half.
const NOTES_IN_ROUND = 3 * 14;

// The real turtle plugin, drawing on a fake stage that records each booking and its time (12 §7).
async function runRound(stage: FakeStage) {
  const turtle = catalog.filter((entry) => entry.info.name === 'turtle');
  const fakeStage = makeTestPlugin('stage', [], {
    start(api) {
      api.services.provide('stage', stage);
    },
  });
  return runMusicProject('frere-jacques-round.json', [fakeStage, ...turtle]);
}

function lineTimes(stage: FakeStage): number[] {
  return stage.bookings.flatMap((booking) =>
    booking.kind === 'draw' && booking.drawing.kind === 'line' ? [booking.at] : [],
  );
}

function sortedTimes(times: number[]): number[] {
  return times.toSorted((first, second) => first - second);
}

test('golden song: a three-voice round where every voice is a turtle matches its trace', async () => {
  const result = await runRound(makeFakeStage());

  expect(result.errors).toEqual([]);
  expect(formatTrace(musicMessages(result.messages))).toBe(
    readTestFile('frere-jacques-round.trace').trimEnd(),
  );
});

test('Drawing and notes line up (visual and sound bookings share the same times).', async () => {
  const stage = makeFakeStage();

  const { bookings } = await runRound(stage);

  const noteTimes = bookings.notes.map((booking) => booking.at);
  expect(noteTimes).toHaveLength(NOTES_IN_ROUND);
  expect(sortedTimes(lineTimes(stage))).toEqual(sortedTimes(noteTimes));
});
