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

// The `index`th quarter note of thread 1, a C4 from note block n1, n2…
function notePlayed(index: number, pitch = 'C 4'): SentMessage {
  const data = {
    thread: 1,
    pitches: [pitch],
    drums: [],
    start: index * 0.5,
    length: 0.5,
    wholeNotesPlayed: `${String(index)}/4`,
    noteValue: '1/4',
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

async function tapFirstNote(secondPitch = 'C 4') {
  const { program, applied } = fakeProgram(THREE_QUARTERS);
  const liveScore = await showLiveScore((base) => {
    base.program = program;
    base.tools.showBlock = () => undefined;
  });
  chooseEditMode();
  await liveScore.send(notePlayed(0), notePlayed(1, secondPitch), notePlayed(2));
  fireEvent.click(document.querySelector('[data-block="p1"]') ?? document.body);
  return { applied, status: () => screen.getByRole('status').textContent };
}

test('no note buttons show until a note is picked', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(notePlayed(0));

  expect(screen.queryByRole('button', { name: 'Tie' })).toBeNull();
});

test('tapping a note picks it, and its Tie button ties it to the next note in one edit step', async () => {
  const { applied, status } = await tapFirstNote();

  expect(document.querySelector('[data-block="p1"]')?.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Tie' }));

  expect(applied.map(({ label }) => label)).toEqual(['live-score.steps.tie']);
  expect(status()).toBe('Tied to the next note. Press Play to hear it.');
});

test('the Tie button shows why two notes with no pitch in common are not tied', async () => {
  const { applied, status } = await tapFirstNote('D 4');

  fireEvent.click(screen.getByRole('button', { name: 'Tie' }));

  expect(applied).toEqual([]);
  expect(status()).toBe('A tie joins the same pitch, and these notes share none.');
});

test('Tuplet… offers how many notes, and 3 makes a tuplet of the picked note and the next two', async () => {
  const { applied, status } = await tapFirstNote();

  fireEvent.click(screen.getByRole('button', { name: 'Tuplet…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Tuplet of 3 notes' }));

  expect(applied[0]?.changes).toContainEqual({
    kind: 'addBlock',
    id: 'score1',
    block: { name: 'music.tuplet', slots: { value: '1/2' } },
  });
  expect(status()).toBe('Made a tuplet of 3 notes. Press Play to hear it.');
  expect(screen.queryByRole('button', { name: 'Tuplet of 3 notes' })).toBeNull();
});

test('Escape drops the pick, and the note buttons go', async () => {
  await tapFirstNote();
  expect(screen.queryByRole('button', { name: 'Tie' })).not.toBeNull();

  fireEvent.keyDown(document.querySelector('[data-block="p1"]') ?? document.body, {
    key: 'Escape',
  });

  expect(screen.queryByRole('button', { name: 'Tie' })).toBeNull();
});
