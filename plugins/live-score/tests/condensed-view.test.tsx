// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function notePlayed(changes: PlainObject = {}): SentMessage {
  const data = {
    thread: 1,
    pitches: ['C 5'],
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
  return { name: 'music.notePlayed', data: { ...data, ...changes }, runTime: 0 };
}

// A high part on thread 1 and a low part on thread 2, at the same time.
const TWO_PARTS = [
  notePlayed(),
  notePlayed({ thread: 2, pitches: ['C 3'], block: 'n2', pitchBlocks: ['p2'] }),
];

function showCondensed(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Condensed' }));
}

test('Condensed puts every pitched part on one grand staff', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(...TWO_PARTS);
  expect(document.querySelectorAll('[data-staff="pitch"]')).toHaveLength(2);

  showCondensed();

  const staves = document.querySelectorAll('[data-staff="pitch"]');
  expect(staves).toHaveLength(1);
  expect(staves[0]?.querySelector('[data-block="p1"]')).not.toBeNull();
  expect(staves[0]?.querySelector('[data-block="p2"]')).not.toBeNull();
  expect(screen.getByText('All parts')).toBeTruthy();
});

test('clicking a head in Condensed shows its block', async () => {
  const shown: string[] = [];
  const liveScore = await showLiveScore((base) => {
    base.tools.showBlock = (id) => shown.push(id);
  });
  await liveScore.send(...TWO_PARTS);
  showCondensed();

  fireEvent.click(document.querySelector('[data-block="p2"]') ?? document.body);

  expect(shown).toEqual(['p2']);
});

test('in Edit, a key that would change a note in Condensed says to switch to Separate parts', async () => {
  const liveScore = await showLiveScore();
  chooseEditMode();
  await liveScore.send(...TWO_PARTS);
  showCondensed();
  const head = document.querySelector('[data-block="p1"]') ?? document.body;

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });

  expect(screen.getByRole('status').textContent).toBe('Switch to Separate parts to edit.');
});

test('drums keep their own staff under the grand staff in Condensed', async () => {
  const liveScore = await showLiveScore();
  const drums = { thread: 2, pitches: [], drums: ['drums.snare'], pitchBlocks: [] };
  await liveScore.send(notePlayed(), notePlayed({ ...drums, block: 'n2', drumBlocks: ['d1'] }));

  showCondensed();

  const rows = [...document.querySelectorAll('[data-staff]')].map((row) =>
    row.getAttribute('data-staff'),
  );
  expect(rows).toEqual(['pitch', 'drum']);
});

test('the piano roll shows the separate parts', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(...TWO_PARTS);
  showCondensed();

  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));

  expect(screen.getByRole('button', { name: 'Separate parts' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
});
