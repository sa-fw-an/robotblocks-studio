// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { ProjectBlock, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { chooseDrum } from '../edit-drum';
import { fakeProgram } from './fake-program';
import { scoreDrumAt } from './score-drums';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function drumPlayed(drum: string, drumBlock: string, start: number): SentMessage {
  const data = {
    thread: 1,
    pitches: [],
    drums: [drum],
    start,
    length: 0.5,
    wholeNotesPlayed: '0',
    noteValue: '1/4',
    block: `n${drumBlock}`,
    pitchBlocks: [],
    drumBlocks: [drumBlock],
  };
  return { name: 'music.notePlayed', data, runTime: start };
}

// The stand-in drum table puts the snare on C5 and every other drum on G5, four steps higher.
async function showSnareAndHiHat(snareBlock: ProjectBlock) {
  const { program, applied } = fakeProgram({ d1: snareBlock });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(drumPlayed('drums.snare', 'd1', 0), drumPlayed('drums.hi-hat', 'd2', 0.5));
  const snare = document.querySelector('[data-block="d1"]') ?? document.body;
  return { liveScore, applied, snare };
}

const SNARE: ProjectBlock = { name: 'drums.play-drum', slots: { drum: 'snare' } };

test('a drum lands on the nearest line with a drum on the side it moved to', () => {
  const placeDrum = (instrument: string) =>
    scoreDrumAt(instrument, instrument === 'drums.kick' ? 'F4' : 'C5');

  expect(chooseDrum(['drums.kick', 'drums.snare'], placeDrum, 35, -1)).toBe('drums.kick');
  expect(chooseDrum(['drums.kick', 'drums.snare'], placeDrum, 35, 1)).toBeUndefined();
});

test('dragging a drum head up to the hi-hat line makes its block play the hi-hat', async () => {
  const { liveScore, applied, snare } = await showSnareAndHiHat(SNARE);

  fireEvent.pointerDown(snare, { clientX: 24, clientY: 100 });
  fireEvent.pointerMove(snare, { clientX: 24, clientY: 84 });
  fireEvent.pointerUp(snare);
  await liveScore.send();

  expect(applied).toHaveLength(1);
  expect(applied[0]).toMatchObject({
    label: 'live-score.steps.drum',
    changes: [{ kind: 'setSlot', id: 'd1', slot: 'drum', before: 'snare', after: 'hi-hat' }],
  });
  expect(document.querySelector('[data-block="d1"] title')?.textContent).toBe('hi-hat');
});

test('Up on a picked drum with no drum line above changes nothing and stays on it', async () => {
  const { applied } = await showSnareAndHiHat(SNARE);
  const hiHat = document.querySelector<SVGElement>('[data-block="d2"]');
  hiHat?.focus();

  fireEvent.keyDown(hiHat ?? document.body, { key: ' ' });
  fireEvent.keyDown(hiHat ?? document.body, { key: 'ArrowUp' });

  expect(applied).toEqual([]);
  expect(document.activeElement).toBe(hiHat);
});

test('a drum made by set-drum is not moved, and the score says why', async () => {
  const { applied, snare } = await showSnareAndHiHat({
    name: 'music.pitch',
    slots: { pitch: { name: 'sol', octave: 4 } },
  });

  fireEvent.keyDown(snare, { key: ' ' });
  fireEvent.keyDown(snare, { key: 'ArrowUp' });

  expect(applied).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe(
    'This drum comes from a set drum block. Change it in the blocks.',
  );
});
