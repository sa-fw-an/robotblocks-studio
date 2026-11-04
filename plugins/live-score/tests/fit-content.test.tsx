// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import type { SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { staffRange, stepY } from '../staff-layout';
import { ROOM_BELOW_PIXELS } from '../tools/score-area';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function notePlayed(start: number): SentMessage {
  const data = {
    thread: 1,
    pitches: ['sol 4'],
    drums: [],
    start,
    length: 0.5,
    wholeNotesPlayed: String(start * 2),
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
  };
  return { name: 'music.notePlayed', data, runTime: start };
}

function content(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.live-score-content');
}

test('the room under the last staff is one staff tall, not the rest of the window', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed(0));
  const treble = staffRange('treble', []);

  expect(content()?.style.paddingBottom).toBe(`${String(ROOM_BELOW_PIXELS)}px`);
  expect(ROOM_BELOW_PIXELS).toBe(stepY(treble, 30) - stepY(treble, 38));
  expect(content()?.style.minHeight).toBe('');
});

test("before the first Play the empty words come just before the score's frame, which they hide", async () => {
  const liveScore = await showLiveScore();

  expect(document.querySelector('.live-score-empty + .live-score-scroll')).not.toBeNull();
  await liveScore.send(notePlayed(0));
  expect(document.querySelector('.live-score-empty')).toBeNull();
});

test('the score grows as wide as its bars: a later note makes it wider', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed(0));
  const before = parseFloat(content()?.style.width ?? '0');

  await liveScore.send(notePlayed(4));

  expect(parseFloat(content()?.style.width ?? '0')).toBeGreaterThan(before);
});
