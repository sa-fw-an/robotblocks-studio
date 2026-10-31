// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTE = {
  thread: 1,
  pitches: ['sol 4'],
  drums: [],
  instrument: 'electronic synth',
  start: 0,
  length: 0.5,
  wholeNotesPlayed: '0',
  noteValue: '1/4',
  block: 'n1',
  pitchBlocks: ['p1'],
  drumBlocks: [],
};

test('before Play, the window says how to see the score', async () => {
  await showLiveScore();

  expect(screen.getByText('Press Play to see the score here.')).toBeTruthy();
});

test('a thread shows under its Start block name once it plays a note', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    { name: 'run.started', data: {}, runTime: 0 },
    { name: 'run.threadStarted', data: { stack: 's1', name: 'melody' }, runTime: 0 },
    { name: 'music.notePlayed', data: NOTE, runTime: 0 },
  );

  expect(screen.getByText('melody')).toBeTruthy();
});
