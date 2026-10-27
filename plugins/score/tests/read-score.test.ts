import type { HeadlessRender, Project, SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readScore } from '../read-score';

const PROJECT: Project = {
  format: 1,
  id: 'p_test',
  title: 'Song',
  created: '2026-10-22T00:00:00Z',
  modified: '2026-10-22T00:00:00Z',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

const GOOD_NOTE = {
  thread: 1,
  pitches: ['sol 4'],
  drums: [],
  start: 0,
  wholeNotesPlayed: '0/1',
  noteValue: '1/4',
};

function renderOf(messages: SentMessage[]): HeadlessRender {
  return { bookings: [], messages, endReason: 'finished', endTime: 1 };
}

test('music messages with missing or wrong fields are skipped, and the good ones still make the score', () => {
  const render = renderOf([
    { name: 'run.threadStarted', data: 'not a thread' },
    { name: 'run.threadStarted', data: { stack: 's1', name: 'Song' } },
    { name: 'music.tempoChanged', data: { bpm: 'fast' } },
    { name: 'music.meterChanged', data: { thread: 1, beatsPerBar: '3', beatValue: '1/4' } },
    { name: 'music.notePlayed', data: { thread: 1 } },
    { name: 'music.notePlayed', data: 7 },
    { name: 'music.notePlayed', data: { ...GOOD_NOTE, thread: 2 } },
  ]);

  const score = readScore(PROJECT, render);

  expect(score.tempo).toBe(90);
  expect(score.parts).toHaveLength(1);
  expect(score.parts[0]?.name).toBe('Song');
  expect(score.parts[0]?.meter.beatsPerBar).toBe(4);
});
