// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type * as Signs from '../tools/accidental-sign';
import { notePlayed } from './note-played';
import { showLiveScore } from './show-live-score';

const drawnSigns: number[] = [];

// Counts each time a sign is drawn, as React leaves no other trace of drawing the same thing again.
vi.mock('../tools/accidental-sign', async (importActual) => {
  const actual = await importActual<typeof Signs>();
  const AccidentalSign: typeof actual.AccidentalSign = (props) => {
    drawnSigns.push(props.alter);
    return actual.AccidentalSign(props);
  };
  return { AccidentalSign };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  drawnSigns.length = 0;
});

const SHARP = notePlayed({ pitches: ['F♯ 4'] });

function laterNote(pitch: string) {
  return notePlayed({ pitches: [pitch], start: 0.5, wholeNotesPlayed: '1/4' });
}

test('a new note leaves the notes before it as they were drawn', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(SHARP);

  await liveScore.send(laterNote('G 4'));

  expect(drawnSigns).toEqual([1]);
});

test('a high note that makes the staff taller moves the notes before it', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(SHARP);
  const placeOf = () => document.querySelector('[data-alter="1"]')?.getAttribute('transform');
  const before = placeOf();

  await liveScore.send(laterNote('G 7'));

  expect(drawnSigns).toEqual([1, 1]);
  expect(placeOf()).not.toBe(before);
});
