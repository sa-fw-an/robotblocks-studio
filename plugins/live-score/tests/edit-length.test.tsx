// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A quarter note of sol 4, half a second long, played by note block n1.
const NOTE_PLAYED: SentMessage = {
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

async function showNote(noteBlock: ProjectBlock) {
  const { program, applied } = fakeProgram({ n1: noteBlock });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(NOTE_PLAYED);
  return { liveScore, applied };
}

const QUARTER_NOTE: ProjectBlock = { name: 'music.note', slots: { value: '1/4' } };

test('dragging the end of a piano-roll bar to twice its length makes the note a half note', async () => {
  const { liveScore, applied } = await showNote(QUARTER_NOTE);
  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));
  await liveScore.send();
  const end = document.querySelector('.live-score-roll-end') ?? document.body;

  fireEvent.pointerDown(end, { clientX: 74, clientY: 10 });
  fireEvent.pointerMove(end, { clientX: 124, clientY: 10 });
  fireEvent.pointerUp(end);

  expect(applied).toHaveLength(1);
  expect(applied[0]).toMatchObject({
    label: 'live-score.steps.length',
    changes: [{ kind: 'setSlot', id: 'n1', slot: 'value', before: '1/4', after: '1/2' }],
    focus: ['n1'],
  });
  expect(screen.getByRole('status').textContent).toBe('Changed to half note.');
});

test('Shift+Left on a picked note makes it one value shorter', async () => {
  const { applied } = await showNote(QUARTER_NOTE);
  const head = document.querySelector('[data-block="p1"]') ?? document.body;

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowLeft', shiftKey: true });

  expect(applied[0]?.changes[0]).toMatchObject({ before: '1/4', after: '1/8' });
});

test('Shift+Right on a half note saves a whole note as the number 1', async () => {
  const { applied } = await showNote({ name: 'music.note', slots: { value: '1/2' } });
  const head = document.querySelector('[data-block="p1"]') ?? document.body;

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowRight', shiftKey: true });

  expect(applied[0]?.changes[0]).toMatchObject({ before: '1/2', after: 1 });
});
