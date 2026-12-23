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

// A quarter note of this pitch from note block `block`, the `index`th note of thread 1.
function notePlayed(block: string, pitch: string, hz: number, index: number): SentMessage {
  const data = {
    thread: 1,
    pitches: [pitch],
    drums: [],
    start: index * 0.5,
    length: 0.5,
    wholeNotesPlayed: `${String(index)}/4`,
    noteValue: '1/4',
    block,
    pitchBlocks: [`p${block}`],
    drumBlocks: [],
    hz: [hz],
  };
  return { name: 'music.notePlayed', data, runTime: index * 0.5 };
}

async function pressTOnFirstNote(blocks: Record<string, ProjectBlock>, second: SentMessage) {
  const { program, applied } = fakeProgram(blocks);
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(notePlayed('n1', 'C 4', 261.63, 0), second);
  const head = document.querySelector('[data-block="pn1"]') ?? document.body;
  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 't' });
  return { applied, status: screen.getByRole('status').textContent };
}

const TWO_NOTES: Record<string, ProjectBlock> = {
  s1: { name: 'logic.start', inside: { do: 'n1' } },
  n1: { name: 'music.note', slots: { value: '1/4' }, next: 'n2' },
  n2: { name: 'music.note', slots: { value: '1/4' } },
};

test('T on a picked note wraps it and the next note in one tie block, in one edit step', async () => {
  const { applied, status } = await pressTOnFirstNote(
    TWO_NOTES,
    notePlayed('n2', 'C 4', 261.63, 1),
  );

  expect(applied).toHaveLength(1);
  expect(applied[0]?.label).toBe('live-score.steps.tie');
  expect(applied[0]?.changes).toContainEqual({
    kind: 'addBlock',
    id: 'score1',
    block: { name: 'music.tie' },
  });
  expect(status).toBe('Tied to the next note. Press Play to hear it.');
});

test('T on a note in a tie block takes the tie away, its notes staying where it was', async () => {
  const blocks: Record<string, ProjectBlock> = {
    s1: { name: 'logic.start', inside: { do: 't1' } },
    t1: { name: 'music.tie', inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, next: 'n2' },
    n2: { name: 'music.note', slots: { value: '1/4' } },
  };

  const { applied } = await pressTOnFirstNote(blocks, notePlayed('n2', 'C 4', 261.63, 1));

  expect(applied[0]?.label).toBe('live-score.steps.untie');
  expect(applied[0]?.changes).toContainEqual({
    kind: 'setLink',
    parent: 's1',
    place: { kind: 'mouth', mouth: 'do' },
    before: 't1',
    after: 'n1',
  });
  expect(applied[0]?.changes.at(-1)).toEqual({
    kind: 'removeBlock',
    id: 't1',
    block: { name: 'music.tie' },
  });
});

test('two notes with no pitch in common are not tied, and the score says why', async () => {
  const { applied, status } = await pressTOnFirstNote(
    TWO_NOTES,
    notePlayed('n2', 'D 4', 293.66, 1),
  );

  expect(applied).toEqual([]);
  expect(status).toBe('A tie joins the same pitch, and these notes share none.');
});

test('a next note that is not the block right after is tied only in the blocks', async () => {
  const blocks = { ...TWO_NOTES, n1: { name: 'music.note', slots: { value: '1/4' } } };

  const { applied, status } = await pressTOnFirstNote(blocks, notePlayed('n2', 'C 4', 261.63, 1));

  expect(applied).toEqual([]);
  expect(status).toBe(
    'The next note is not the block right after this one. Tie them in the blocks.',
  );
});
