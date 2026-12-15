// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import type { SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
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
    wholeNotesPlayed: String(start / 2),
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
  };
  return { name: 'music.notePlayed', data, runTime: start };
}

function passStarted(pass: number, runTime: number): SentMessage {
  return { name: 'logic.passStarted', data: { thread: 1, block: 'r1', pass }, runTime };
}

// A repeat round one note, which played it three times.
async function showRepeat() {
  const shown: string[] = [];
  const { program } = fakeProgram({
    r1: { name: 'logic.repeat', inside: { do: 'n1' } },
    n1: { name: 'music.note', inside: { do: 'p1' } },
    p1: { name: 'music.pitch' },
  });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
    base.tools.showBlock = (id) => shown.push(id);
  });
  await liveScore.send(
    ...[0, 0.5, 1].flatMap((start, index) => [passStarted(index + 1, start), notePlayed(start)]),
  );
  const bracket = document.querySelector('.live-score-loop');
  if (bracket === null) throw new Error('No loop bracket');
  return { shown, bracket };
}

test('notes a loop repeated get a bracket above the staves, marked with its passes', async () => {
  const { bracket } = await showRepeat();

  expect(bracket.closest('[data-staff]')?.getAttribute('data-staff')).toBe('loops');
  expect(bracket.textContent).toBe('×3');
  expect(bracket.querySelectorAll('.live-score-loop-divider')).toHaveLength(2);
  expect(bracket.getAttribute('aria-label')).toBe('Loop, 3 passes, turtle 1');
});

test('clicking a bracket, or Enter on it, shows its loop block', async () => {
  const { shown, bracket } = await showRepeat();

  fireEvent.click(bracket);
  fireEvent.keyDown(bracket, { key: 'Enter' });

  expect(shown).toEqual(['r1', 'r1']);
});

test('Up from a note reaches the bracket above it', async () => {
  const { bracket } = await showRepeat();
  const note = document.querySelector<SVGElement>('[data-block="p1"]');
  note?.focus();

  fireEvent.keyDown(note ?? document.body, { key: 'ArrowUp' });

  expect(document.activeElement).toBe(bracket);
});
