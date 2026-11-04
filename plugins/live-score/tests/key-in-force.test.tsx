// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { ScoreKey } from '../../score/services';
import { staffRange } from '../staff-layout';
import type { Clef } from '../staff-layout';
import { ScrollEdgeContext } from '../tools/key-in-force';
import { ClefSign } from '../tools/staff-name';
import type { KeyPlace } from '../tools/staff-signatures';

afterEach(cleanup);

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const B_FLAT_MAJOR: ScoreKey = { tonic: { step: 'B', alter: -1 }, mode: 'major', fifths: -2 };
const D_MAJOR: ScoreKey = { tonic: { step: 'D', alter: 0 }, mode: 'major', fifths: 2 };
// The first key signature starts here on the timeline, and a later change at bar 3.
const START_X = 8;
const CHANGE_X = 400;

// Draws a staff's name cell with the view scrolled to `edge` along the timeline.
function drawNameCell(clef: Clef, keys: KeyPlace[], edge: number) {
  const scrolled = { read: () => edge, subscribe: () => () => undefined };
  render(
    <ScrollEdgeContext value={scrolled}>
      <ClefSign clef={clef} range={staffRange(clef, [])} keys={keys} />
    </ScrollEdgeContext>,
  );
}

function signsShown(alter: number): number {
  return document.querySelectorAll(`[data-key-in-force] [data-alter="${String(alter)}"]`).length;
}

test('after scrolling past bar 1, a key of 2 flats shows its 2 flats after the clef', () => {
  drawNameCell('treble', [{ key: B_FLAT_MAJOR, x: START_X }], 200);

  expect(signsShown(-1)).toBe(2);
});

test('before scrolling, the key shows only on the timeline, not again after the clef', () => {
  drawNameCell('treble', [{ key: B_FLAT_MAJOR, x: START_X }], 0);

  expect(document.querySelector('[data-key-in-force]')).toBeNull();
});

test('C major shows no signs after the clef', () => {
  drawNameCell('treble', [{ key: C_MAJOR, x: START_X }], 200);

  expect(document.querySelectorAll('[data-key-in-force] .live-score-sign')).toHaveLength(0);
});

test('past a key change, the new key shows after the clef', () => {
  const keys = [
    { key: B_FLAT_MAJOR, x: START_X },
    { key: D_MAJOR, x: CHANGE_X },
  ];

  drawNameCell('treble', keys, CHANGE_X + 50);

  expect(signsShown(1)).toBe(2);
  expect(signsShown(-1)).toBe(0);
});

test('a grand staff shows the key on both its staves', () => {
  drawNameCell('grand', [{ key: B_FLAT_MAJOR, x: START_X }], 200);

  expect(signsShown(-1)).toBe(4);
});
