// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
import { chooseEditMode, showLiveScore } from './show-live-score';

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

const SOL_4: ProjectBlock = { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } };

async function showPitch(pitchBlock: ProjectBlock, played = notePlayed()) {
  const { program, applied } = fakeProgram({ p1: pitchBlock });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(played);
  const head = document.querySelector('[data-block="p1"]') ?? document.body;
  return { liveScore, applied, head };
}

test('dragging a pitch head up two steps changes its pitch block in one edit step', async () => {
  const { liveScore, applied, head } = await showPitch(SOL_4);

  fireEvent.pointerDown(head, { clientX: 10, clientY: 100 });
  fireEvent.pointerMove(head, { clientX: 10, clientY: 92 });
  fireEvent.pointerUp(head);
  await liveScore.send();

  expect(applied).toEqual([
    {
      label: 'live-score.steps.pitch',
      source: 'tool',
      changes: [
        {
          kind: 'setSlot',
          id: 'p1',
          slot: 'pitch',
          before: { name: 'sol', octave: 4 },
          after: { name: 'ti', octave: 4 },
        },
      ],
      focus: ['p1'],
    },
  ]);
  expect(document.querySelector('[data-block="p1"] title')?.textContent).toBe('B 4');
});

test('Space picks a pitch, and Down then moves it one step down', async () => {
  const { applied, head } = await showPitch(SOL_4);

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowDown' });

  expect(applied[0]?.changes[0]).toMatchObject({ after: { name: 'fa', octave: 4 } });
  expect(screen.getByRole('status').textContent).toBe('Changed to fa 4.');
});

test('a changed pitch shows dashed until the next Play', async () => {
  const { liveScore, head } = await showPitch(SOL_4);

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });
  await liveScore.send();
  expect(document.querySelector('[data-block="p1"]')?.classList.contains('is-changed')).toBe(true);

  await liveScore.send({ name: 'run.started', data: {}, runTime: 0 }, notePlayed());
  expect(document.querySelector('[data-block="p1"]')?.classList.contains('is-changed')).toBe(false);
});

test('picking a pitch whose block played more than once says it changes every place', async () => {
  const { liveScore, head } = await showPitch(SOL_4);
  await liveScore.send(notePlayed({ start: 0.5 }), notePlayed({ start: 1 }));

  fireEvent.keyDown(head, { key: ' ' });

  expect(screen.getByRole('status').textContent).toBe('Changes all 3 places this block plays.');
});

test('a pitch from a plugged block is not changed, and the score says why', async () => {
  const { applied, head } = await showPitch({
    name: 'music.pitch',
    slots: { pitch: { block: 'b9' } },
  });

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    'This comes from other blocks. Change it in the blocks.',
  );
});

const LA_4 = { name: 'la', octave: 4 };
const MI_4: ProjectBlock = { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } } };

test('inside a transpose up 2, mi up one step is written fa and shows sol 4, without the old sharp', async () => {
  const played = notePlayed({ pitches: ['fa♯ 4'], noteShift: 2, pitchShifts: [2] });
  const { applied, head } = await showPitch(MI_4, played);

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });

  expect(applied[0]?.changes[0]).toMatchObject({ after: { name: 'fa', octave: 4 } });
  expect(screen.getByRole('status').textContent).toBe('Changed to sol 4.');
});

test('outside a transpose a pitch keeps its sharp as it steps: fa♯ up one is sol♯', async () => {
  const sharp: ProjectBlock = { name: 'music.pitch', slots: { pitch: { name: 'fa#', octave: 4 } } };
  const { applied, head } = await showPitch(sharp, notePlayed({ pitches: ['fa♯ 4'] }));

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });

  expect(applied[0]?.changes[0]).toMatchObject({ after: { name: 'sol#', octave: 4 } });
  expect(screen.getByRole('status').textContent).toBe('Changed to sol♯ 4.');
});

test('a pitch inside an invert is not changed, and the score says why', async () => {
  const played = notePlayed({ pitches: ['do 4'], noteShift: null, pitchShifts: [null] });
  const { applied, head } = await showPitch(MI_4, played);

  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    'Blocks like invert around this note move each pitch differently. Change it in the blocks.',
  );
});

async function showTiedPitch(first: ProjectBlock) {
  const { program, applied } = fakeProgram({ p1: first, p2: SOL_4 });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(notePlayed({ pitchBlocks: ['p2'], tiedPitchBlocks: [['p1', 'p2']] }));
  const head = document.querySelector('[data-block="p2"]') ?? document.body;
  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });
  return applied;
}

test('a tied note changes the pitch block of every note the tie joined, in one edit step', async () => {
  const applied = await showTiedPitch(SOL_4);

  expect(applied).toHaveLength(1);
  expect(applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'p2', slot: 'pitch', before: SOL_4.slots?.pitch, after: LA_4 },
    { kind: 'setSlot', id: 'p1', slot: 'pitch', before: SOL_4.slots?.pitch, after: LA_4 },
  ]);
});

test('a tied note whose blocks write its pitch differently is not changed', async () => {
  const applied = await showTiedPitch({
    name: 'music.pitch',
    slots: { pitch: { name: 'G', octave: 4 } },
  });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    "These tied notes are written differently, so they can't change together. Change them in the blocks.",
  );
});

const SOL_HZ = 392;

// Two different chords share sol, so a tie holds the first chord's sol on into the second.
async function showHeldSol(firstSol: ProjectBlock) {
  const { program, applied } = fakeProgram({ p1: firstSol, p2: SOL_4 });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  const first = { pitches: ['sol 4', 'mi 4'], pitchBlocks: ['p1', 'p3'], hz: [SOL_HZ, 330] };
  const second = {
    ...{ pitches: ['sol 4', 'do 4'], pitchBlocks: ['p2', 'p4'], hz: [SOL_HZ, 262] },
    ...{ start: 0.5, wholeNotesPlayed: '1/4', block: 'n2', heldHz: [SOL_HZ] },
    heldFromBlocks: [['p1'], []],
  };
  await liveScore.send(notePlayed(first), notePlayed(second));
  return applied;
}

function stepUp(pitchBlock: string) {
  const head = document.querySelector(`[data-block="${pitchBlock}"]`) ?? document.body;
  fireEvent.keyDown(head, { key: ' ' });
  fireEvent.keyDown(head, { key: 'ArrowUp' });
}

test('a pitch a tie holds on into the next chord changes both chords in one edit step', async () => {
  const applied = await showHeldSol(SOL_4);

  stepUp('p2');

  expect(applied).toHaveLength(1);
  expect(applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'p2', slot: 'pitch', before: SOL_4.slots?.pitch, after: LA_4 },
    { kind: 'setSlot', id: 'p1', slot: 'pitch', before: SOL_4.slots?.pitch, after: LA_4 },
  ]);
});

test('the earlier chord of a held pitch changes the later chord too', async () => {
  const applied = await showHeldSol(SOL_4);

  stepUp('p1');

  expect(applied[0]?.changes).toMatchObject([{ id: 'p1' }, { id: 'p2' }]);
});

test('a held pitch whose two blocks write it differently is not changed, and the score says why', async () => {
  const applied = await showHeldSol({
    name: 'music.pitch',
    slots: { pitch: { name: 'G', octave: 4 } },
  });

  stepUp('p2');

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    "These tied notes are written differently, so they can't change together. Change them in the blocks.",
  );
});
