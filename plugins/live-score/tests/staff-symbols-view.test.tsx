// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { ScoreKey, ScorePitch, WrittenNote } from '../../score/services';
import { staffRange, stepY } from '../staff-layout';
import { ClefSign } from '../tools/staff-name';
import { WrittenStaff } from '../tools/written-staff';
import { planWrittenStaff } from '../written-staff-plan';
import { drawnPlace } from './drawn-place';
import { meterNumbers } from './fake-score';

afterEach(cleanup);

const LABELS = { words: (key: string) => key, threadName: '', meterNumbers };
const D_MAJOR: ScoreKey = { tonic: { step: 'D', alter: 0 }, mode: 'major', fifths: 2 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };
const F5 = 38;
const C5 = 35;
const G4 = 32;

function note(pitch: ScorePitch, dots = 0): WrittenNote {
  const value = makeFraction(1, 2);
  return { pitches: [pitch], drums: [], value, dots, length: value, isTiedToNext: false };
}

function drawStaff(notes: WrittenNote[]) {
  const part = { name: '', clef: 'treble' as const, key: D_MAJOR, meter: FOUR_FOUR };
  const plan = planWrittenStaff({ ...part, measures: [{ notes }] }, 'pitch', 90);
  render(<WrittenStaff plan={plan} barLines={[]} width={600} labels={LABELS} hasTempo={false} />);
  return plan.range;
}

test('the drawn treble clef is anchored on the G line', () => {
  const range = staffRange('treble', []);

  render(<ClefSign clef="treble" range={range} keys={[]} />);

  const clef = document.querySelector('[data-clef="treble"]');
  expect(clef === null ? undefined : drawnPlace(clef).y).toBe(stepY(range, G4));
});

test("each drawn key signature sharp sits on its line or space's y", () => {
  const range = drawStaff([note({ step: 'G', alter: 0, octave: 4 })]);

  const ys = [...document.querySelectorAll('.live-score-sign')].map((sign) => drawnPlace(sign).y);
  expect(ys).toEqual([stepY(range, F5), stepY(range, C5)]);
});

test("an accidental before a head is centred on the head's line or space", () => {
  drawStaff([note({ step: 'G', alter: 1, octave: 4 })]);

  const head = document.querySelector('ellipse.live-score-head');
  const sign = document.querySelector('.live-score-note .live-score-sign');
  expect(sign === null ? undefined : drawnPlace(sign).y).toBe(Number(head?.getAttribute('cy')));
});

test("a time signature's numbers stand on the middle and bottom lines", () => {
  const range = drawStaff([note({ step: 'G', alter: 0, octave: 4 })]);

  const numbers = [...document.querySelectorAll('.live-score-time')];
  expect(numbers.map((number) => Number(number.getAttribute('y')))).toEqual([
    stepY(range, 34),
    stepY(range, 30),
  ]);
});

test('a dotted head on a line has its dot in the space above', () => {
  const range = drawStaff([note({ step: 'G', alter: 0, octave: 4 }, 1)]);

  const dot = document.querySelector('circle.live-score-head');
  expect(Number(dot?.getAttribute('cy'))).toBe(stepY(range, G4 + 1));
});

test('a grand staff draws a brace and a system line joining its two staves', () => {
  const range = staffRange('grand', []);

  render(<ClefSign clef="grand" range={range} keys={[]} />);

  const line = document.querySelector('.live-score-system-line');
  expect(document.querySelector('.live-score-brace')).not.toBeNull();
  expect(Number(line?.getAttribute('y1'))).toBe(stepY(range, F5));
  expect(Number(line?.getAttribute('y2'))).toBe(stepY(range, 18));
});
