// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
import { chooseEditMode, showLiveScore } from './show-live-score';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// The `index`th note of thread 1, of this value, from note block n1, n2…
function notePlayed(index: number, noteValue: string): SentMessage {
  const data = {
    thread: 1,
    pitches: ['C 4'],
    drums: [],
    start: index * 0.5,
    length: 0.5,
    wholeNotesPlayed: `${String(index)}/4`,
    noteValue,
    block: `n${String(index + 1)}`,
    pitchBlocks: [`p${String(index + 1)}`],
    drumBlocks: [],
  };
  return { name: 'music.notePlayed', data, runTime: index * 0.5 };
}

const THREE_QUARTERS: Record<string, ProjectBlock> = {
  s1: { name: 'logic.start', inside: { do: 'n1' } },
  n1: { name: 'music.note', slots: { value: '1/4' }, next: 'n2' },
  n2: { name: 'music.note', slots: { value: '1/4' }, next: 'n3' },
  n3: { name: 'music.note', slots: { value: '1/4' } },
};

async function pressOnFirstNote(blocks: Record<string, ProjectBlock>, key: string, value = '1/4') {
  const { program, applied } = fakeProgram(blocks);
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(notePlayed(0, value), notePlayed(1, value), notePlayed(2, value));
  const head = document.querySelector('[data-block="p1"]') ?? document.body;
  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key });
  return { applied, status: screen.getByRole('status').textContent };
}

test('3 on a picked note puts it and the next two in a tuplet of a half note, in one edit step', async () => {
  const { applied, status } = await pressOnFirstNote(THREE_QUARTERS, '3');

  expect(applied).toHaveLength(1);
  expect(applied[0]?.label).toBe('live-score.steps.tuplet');
  expect(applied[0]?.changes).toContainEqual({
    kind: 'addBlock',
    id: 'score1',
    block: { name: 'music.tuplet', slots: { value: '1/2' } },
  });
  expect(status).toBe('Made a tuplet of 3 notes. Press Play to hear it.');
});

test('a digit on a note in a tuplet block takes the tuplet away', async () => {
  const blocks: Record<string, ProjectBlock> = {
    ...THREE_QUARTERS,
    s1: { name: 'logic.start', inside: { do: 'u1' } },
    u1: { name: 'music.tuplet', slots: { value: '1/2' }, inside: { do: 'n1' } },
  };

  const { applied } = await pressOnFirstNote(blocks, '3', '1/6');

  expect(applied[0]?.label).toBe('live-score.steps.untuplet');
  expect(applied[0]?.changes.at(-1)).toMatchObject({ kind: 'removeBlock', id: 'u1' });
});

test('more notes than the thread has after this one make no tuplet, and the score says why', async () => {
  const { applied, status } = await pressOnFirstNote(THREE_QUARTERS, '5');

  expect(applied).toEqual([]);
  expect(status).toBe('There are not 5 notes from this one.');
});

test('two quarter notes fill a half note, so they make no tuplet', async () => {
  const { applied, status } = await pressOnFirstNote(THREE_QUARTERS, '2');

  expect(applied).toEqual([]);
  expect(status).toBe('These 2 notes add up to a plain note value, so they make no tuplet.');
});

test('notes already in a tuplet some other way are changed only in the blocks', async () => {
  const blocks = {
    ...THREE_QUARTERS,
    n1: { name: 'music.note', slots: { value: '1/6' }, next: 'n2' },
  };

  const { applied, status } = await pressOnFirstNote(blocks, '3', '1/6');

  expect(applied).toEqual([]);
  expect(status).toBe('This note is already in a tuplet. Change it in the blocks.');
});
