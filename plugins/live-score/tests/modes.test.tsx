// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { BlockId, ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTE: SentMessage = {
  name: 'music.notePlayed',
  data: {
    thread: 1,
    pitches: ['sol 4'],
    drums: [],
    start: 0,
    length: 0.5,
    wholeNotesPlayed: '0',
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
  },
  runTime: 0,
};

const BLOCKS: Record<string, ProjectBlock> = {
  s1: { name: 'logic.start', next: 'n1' },
  n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' } },
  p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
};

// Shows one sol 4 from n1 and p1, in the mode the window opens in.
async function showNote() {
  const { program, applied } = fakeProgram(BLOCKS);
  const shown: BlockId[] = [];
  const liveScore = await showLiveScore((base) => {
    base.program = program;
    base.tools.showBlock = (id) => shown.push(id);
  });
  await liveScore.send(
    { name: 'run.threadStarted', data: { stack: 's1', name: '' }, runTime: 0 },
    NOTE,
  );
  const head = document.querySelector('[data-block="p1"]') ?? document.body;
  return { liveScore, applied, shown, head };
}

test('the score opens in View, with Edit not pressed', async () => {
  await showNote();

  expect(screen.getByRole('button', { name: 'View' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Edit' }).getAttribute('aria-pressed')).toBe('false');
});

test('in View a click on a note highlights it and shows its block, with no edit buttons', async () => {
  const { shown, head } = await showNote();

  fireEvent.click(head);

  expect(head.getAttribute('aria-pressed')).toBe('true');
  expect(shown).toEqual(['p1']);
  expect(screen.queryByRole('button', { name: 'Tie' })).toBeNull();
});

test('in View dragging a pitch head changes nothing', async () => {
  const { applied, head } = await showNote();

  fireEvent.pointerDown(head, { clientX: 10, clientY: 100 });
  fireEvent.pointerMove(head, { clientX: 10, clientY: 92 });
  fireEvent.pointerUp(head);

  expect(applied).toEqual([]);
});

test('in View the edit keys on a picked note change nothing', async () => {
  const { applied, head } = await showNote();

  fireEvent.keyDown(head, { key: ' ' });
  for (const key of ['ArrowUp', 't', '3', 'F2']) fireEvent.keyDown(head, { key });

  expect(applied).toEqual([]);
  expect(document.querySelector('.live-score-number-box')).toBeNull();
});

test('in View a click on an empty spot of the piano roll adds no note', async () => {
  const { liveScore, applied } = await showNote();
  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));
  await liveScore.send();

  fireEvent.click(document.querySelector('[data-roll-thread]') ?? document.body, {
    clientX: 175,
    clientY: 15,
  });

  expect(applied).toEqual([]);
});

test('in Edit the same drag changes the pitch block', async () => {
  const { applied, head } = await showNote();
  chooseEditMode();

  fireEvent.pointerDown(head, { clientX: 10, clientY: 100 });
  fireEvent.pointerMove(head, { clientX: 10, clientY: 92 });
  fireEvent.pointerUp(head);

  expect(applied).toHaveLength(1);
});
