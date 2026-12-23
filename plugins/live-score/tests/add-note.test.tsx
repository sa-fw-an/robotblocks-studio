// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, ProjectBlock, SentMessage } from '@rbs/plugin-api';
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

function notePlayed(changes: PlainObject = {}): SentMessage {
  const data = {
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
  };
  return { name: 'music.notePlayed', data: { ...data, ...changes }, runTime: 0 };
}

// A Start block s1 with note n1 in its mouth, then n2.
const BLOCKS: Record<string, ProjectBlock> = {
  s1: { name: 'logic.start', inside: { do: 'n1' } },
  n1: { name: 'music.note', slots: { value: '1/4' }, next: 'n2' },
  n2: { name: 'music.note', slots: { value: '1/4' } },
};

async function showRoll(...messages: SentMessage[]) {
  const { program, applied } = fakeProgram(BLOCKS);
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(
    { name: 'run.threadStarted', data: { stack: 's1', name: '' }, runTime: 0 },
    ...messages,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Piano roll' }));
  await liveScore.send();
  const roll = document.querySelector('[data-roll-thread]') ?? document.body;
  return { applied, roll };
}

// The roll of a sol 4 shows G♯4 to F♯4; its second row, 15 pixels down, is G4.
test('clicking an empty spot adds a quarter note of that row after the note just before it', async () => {
  const { applied, roll } = await showRoll(notePlayed());

  fireEvent.click(roll, { clientX: 175, clientY: 15 });

  expect(applied).toEqual([
    {
      label: 'live-score.steps.add',
      source: 'tool',
      changes: [
        {
          kind: 'addBlock',
          id: 'score1',
          block: { name: 'music.pitch', slots: { pitch: { name: 'G', octave: 4 } } },
        },
        {
          kind: 'addBlock',
          id: 'score2',
          block: {
            name: 'music.note',
            slots: { value: '1/4' },
            inside: { do: 'score1' },
            next: 'n2',
          },
        },
        { kind: 'setLink', parent: 'n1', place: { kind: 'next' }, before: 'n2', after: 'score2' },
      ],
      focus: ['score2'],
    },
  ]);
  expect(screen.getByRole('status').textContent).toBe('Added G4. Press Play to hear it.');
});

test('a spot before every note adds the note at the end of the stack', async () => {
  const { applied, roll } = await showRoll(notePlayed({ start: 1 }));

  fireEvent.click(roll, { clientX: 106, clientY: 5 });

  expect(applied[0]?.changes.at(-1)).toEqual({
    kind: 'setLink',
    parent: 'n2',
    place: { kind: 'next' },
    before: undefined,
    after: 'score2',
  });
  expect(applied[0]?.changes[0]).toMatchObject({ block: { slots: { pitch: { name: 'G#' } } } });
});

test('a spot after a note that played more than once adds nothing, and says why', async () => {
  const { applied, roll } = await showRoll(notePlayed(), notePlayed({ start: 0.5 }));

  fireEvent.click(roll, { clientX: 216, clientY: 15 });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    'The note before this spot plays more than once. Add the note in the blocks.',
  );
});

test('Insert on a picked piano-roll note adds a note of its row just after it', async () => {
  const { applied } = await showRoll(notePlayed());
  const bar = document.querySelector('[data-block="p1"]') ?? document.body;

  fireEvent.keyDown(bar, { key: ' ' });
  fireEvent.keyDown(bar, { key: 'Insert' });

  expect(applied[0]?.changes.at(-1)).toMatchObject({ parent: 'n1', after: 'score2' });
});

test('a note added after a note inside a transpose up 2 is written 2 lower, so it sounds as its row', async () => {
  const { applied, roll } = await showRoll(notePlayed({ noteShift: 2, pitchShifts: [2] }));

  fireEvent.click(roll, { clientX: 175, clientY: 15 });

  expect(applied[0]?.changes[0]).toMatchObject({
    block: { slots: { pitch: { name: 'F', octave: 4 } } },
  });
  expect(screen.getByRole('status').textContent).toBe('Added G4. Press Play to hear it.');
});

test('a note added after a note inside an invert adds nothing, and says why', async () => {
  const { applied, roll } = await showRoll(notePlayed({ noteShift: null, pitchShifts: [null] }));

  fireEvent.click(roll, { clientX: 175, clientY: 15 });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    'Blocks like invert around this note move each pitch differently. Change it in the blocks.',
  );
});
