// @vitest-environment happy-dom
import { act, cleanup, fireEvent } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function notePlayed(changes: PlainObject = {}): SentMessage {
  const data = {
    thread: 1,
    pitches: ['sol 4'],
    drums: [],
    instrument: 'sound.piano',
    start: 0,
    length: 0.5,
    wholeNotesPlayed: '0',
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
    hz: [392],
  };
  return { name: 'music.notePlayed', data: { ...data, ...changes }, runTime: 0 };
}

function find(selector: string): Element {
  const found = document.querySelector(selector);
  if (found === null) throw new Error(`Nothing matches ${selector}`);
  return found;
}

test('pointing at a note for a moment plays its pitches once, short and quiet', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed());

  fireEvent.pointerOver(find('[data-block="p1"]'));
  vi.advanceTimersByTime(250);

  expect(liveScore.played).toEqual([
    {
      called: 'playNow',
      booking: {
        channel: 'live-score',
        instrument: 'sound.piano',
        hz: 392,
        length: 0.4,
        volume: 30,
      },
    },
  ]);
});

test('sweeping the pointer across a note plays nothing', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed());

  fireEvent.pointerOver(find('[data-block="p1"]'));
  vi.advanceTimersByTime(100);
  fireEvent.pointerOut(find('[data-block="p1"]'));
  vi.advanceTimersByTime(250);

  expect(liveScore.played).toEqual([]);
});

test('P on a focused drum plays its drum', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed({ pitches: [], drums: ['drums.snare'], drumBlocks: ['d1'] }));

  fireEvent.keyDown(find('[data-block="d1"]'), { key: 'p' });

  expect(liveScore.played).toMatchObject([
    { called: 'hitNow', booking: { instrument: 'drums.snare' } },
  ]);
});

test('while the program runs, pointing at a note plays nothing', async () => {
  const liveScore = await showLiveScore((base) => {
    base.engine = { ...base.engine, status: () => 'running' };
  });
  await liveScore.send(notePlayed());

  fireEvent.keyDown(find('[data-block="p1"]'), { key: 'p' });

  expect(liveScore.played).toEqual([]);
});

test('clicking a bar number replays that bar at its own timing, on the sound clock', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(
    notePlayed(),
    notePlayed({ start: 2, wholeNotesPlayed: '1', hz: [440] }),
    notePlayed({ start: 2.5, wholeNotesPlayed: '5/4', drums: ['drums.snare'], hz: [494] }),
  );

  fireEvent.click(find('[data-bar="2"]'));
  await act(() => Promise.resolve());

  // The sound clock is at run time 6 now; the bar starts 0.1 seconds later.
  expect(liveScore.played.map(({ called, booking }) => [called, booking.at])).toEqual([
    ['play', 6.1],
    ['play', 6.6],
    ['hit', 6.6],
  ]);
});

test("in a project set to 3/4, a bar's number replays the notes from its fourth quarter note on", async () => {
  const liveScore = await showLiveScore(undefined, {
    beatsPerBar: 3,
    beatValue: makeFraction(1, 4),
  });
  const quarters = ['0', '1/4', '1/2', '3/4', '1'].map((wholeNotesPlayed, index) =>
    notePlayed({ start: index / 2, wholeNotesPlayed }),
  );
  await liveScore.send(
    { name: 'run.threadStarted', data: { stack: 's1', name: '' }, runTime: 0 },
    ...quarters,
  );

  fireEvent.click(find('[data-bar="2"]'));
  await act(() => Promise.resolve());

  expect(liveScore.played).toHaveLength(2);
});

test('bar 1 has a number too: a button whose tooltip says "Play bar 1"', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed());

  const number = find('[data-bar="1"]');

  expect(number.getAttribute('role')).toBe('button');
  expect(number.querySelector('title')?.textContent).toBe('Play bar 1');
});

test('Right from a note reaches the next bar number, and Enter on it replays that bar', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(notePlayed(), notePlayed({ start: 2, wholeNotesPlayed: '1', hz: [440] }));
  const note = document.querySelector<SVGElement>('[data-block="p1"]');
  note?.focus();

  fireEvent.keyDown(note ?? document.body, { key: 'ArrowRight' });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Enter' });
  await act(() => Promise.resolve());

  expect(document.activeElement?.getAttribute('data-bar')).toBe('2');
  expect(liveScore.played.map(({ booking }) => booking.at)).toEqual([6.1]);
});
