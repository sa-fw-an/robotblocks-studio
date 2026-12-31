import { expect, test } from 'vitest';
import type { ScoreKey } from '../../score/services';
import { keyChangeSigns } from '../key-signature-signs';
import {
  BASS_CLEF_DOTS,
  BASS_CLEF_OUTLINE,
  FLAT_OUTLINE,
  NATURAL_OUTLINE,
  SHARP_OUTLINE,
  TREBLE_CLEF_OUTLINE,
} from '../staff-glyphs';
import { staffRange, STEP_PIXELS, stepY } from '../staff-layout';
import { clefPlaces, dotStep, grandStaffEnds, timeNumberFeet } from '../staff-symbols';

const G4 = 32;
const F3 = 24;
const TREBLE = staffRange('treble', []);
const BASS = staffRange('bass', []);
const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const SEVEN_SHARPS: ScoreKey = { ...C_MAJOR, fifths: 7 };
const SEVEN_FLATS: ScoreKey = { ...C_MAJOR, fifths: -7 };

// Steps by name: C4 is step 28, and each letter is one step.
const STEP: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
function stepOf(name: string): number {
  return 28 + (STEP[name[0] ?? 'C'] ?? 0) + (Number(name[1]) - 4) * 7;
}

// The highest and lowest y an outline reaches, in steps, y down: each point is an x then a y.
function heightOf(outline: string): { top: number; bottom: number } {
  const points = outline.matchAll(/(-?[\d.]+) (-?[\d.]+)/g);
  const ys = [...points].map((point) => Number(point[2]));
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
}

test('a treble clef is anchored on the G line and a bass clef on the F line, alone or on a grand staff', () => {
  const grand = staffRange('grand', []);

  expect(clefPlaces('treble', TREBLE)).toEqual([{ shape: 'treble', y: stepY(TREBLE, G4) }]);
  expect(clefPlaces('bass', BASS)).toEqual([{ shape: 'bass', y: stepY(BASS, F3) }]);
  expect(clefPlaces('grand', grand).map((place) => place.y)).toEqual([
    stepY(grand, G4),
    stepY(grand, F3),
  ]);
});

test('the treble clef spans about seven spaces, from below the bottom line to above the top line', () => {
  const { top, bottom } = heightOf(TREBLE_CLEF_OUTLINE);
  const spaces = (bottom - top) / 2;

  expect(spaces).toBeGreaterThan(6.5);
  expect(spaces).toBeLessThan(7.5);
  expect(G4 - top).toBeGreaterThan(stepOf('F5'));
  expect(G4 - bottom).toBeLessThan(stepOf('E4'));
});

test('the bass clef fills the top of its staff, its dots either side of the F line', () => {
  const { top, bottom } = heightOf(BASS_CLEF_OUTLINE);

  expect(F3 - top).toBeCloseTo(stepOf('A3'), 0);
  expect(F3 - bottom).toBeGreaterThan(stepOf('G2'));
  expect(BASS_CLEF_DOTS.ys).toEqual([-1, 1]);
});

test('treble sharps go on F5 C5 G5 D5 A4 E5 B4 and flats on B4 E5 A4 D5 G4 C5 F4', () => {
  const sharps = keyChangeSigns(C_MAJOR, SEVEN_SHARPS, 'treble').map((sign) => sign.step);
  const flats = keyChangeSigns(C_MAJOR, SEVEN_FLATS, 'treble').map((sign) => sign.step);

  expect(sharps).toEqual(['F5', 'C5', 'G5', 'D5', 'A4', 'E5', 'B4'].map(stepOf));
  expect(flats).toEqual(['B4', 'E5', 'A4', 'D5', 'G4', 'C5', 'F4'].map(stepOf));
});

test('bass sharps and flats go two octaves below the treble ones', () => {
  const sharps = keyChangeSigns(C_MAJOR, SEVEN_SHARPS, 'bass').map((sign) => sign.step);
  const flats = keyChangeSigns(C_MAJOR, SEVEN_FLATS, 'bass').map((sign) => sign.step);

  expect(sharps).toEqual(['F3', 'C3', 'G3', 'D3', 'A2', 'E3', 'B2'].map(stepOf));
  expect(flats).toEqual(['B2', 'E3', 'A2', 'D3', 'G2', 'C3', 'F2'].map(stepOf));
});

test('a sharp and a natural are centred on their line or space', () => {
  for (const outline of [SHARP_OUTLINE, NATURAL_OUTLINE]) {
    const { top, bottom } = heightOf(outline);
    expect((top + bottom) / 2).toBeCloseTo(0, 1);
  }
});

test("a flat's bowl ends on the step below its line or space, its stem rising above", () => {
  const { top, bottom } = heightOf(FLAT_OUTLINE);

  expect(bottom).toBe(1);
  expect(top).toBeLessThan(-4);
});

test('a time signature stands its top number on the middle line and its bottom one on the bottom line', () => {
  expect(timeNumberFeet('treble', TREBLE)).toEqual([
    { top: stepY(TREBLE, stepOf('B4')), bottom: stepY(TREBLE, stepOf('E4')) },
  ]);
  expect(timeNumberFeet('bass', BASS)).toEqual([
    { top: stepY(BASS, stepOf('D3')), bottom: stepY(BASS, stepOf('G2')) },
  ]);
});

test('a dot after a head on a line sits in the space above; after a head in a space, beside it', () => {
  expect(dotStep(stepOf('G4'))).toBe(stepOf('A4'));
  expect(dotStep(stepOf('A4'))).toBe(stepOf('A4'));
});

test('a grand staff leaves two staff heights between its staves, with middle C on a ledger just under the treble', () => {
  const grand = staffRange('grand', []);
  const staffTall = stepY(grand, stepOf('E4')) - stepY(grand, stepOf('F5'));

  const gap = stepY(grand, stepOf('A3')) - stepY(grand, stepOf('E4'));

  expect(gap).toBe(2 * staffTall);
  expect(stepY(grand, stepOf('C4')) - stepY(grand, stepOf('E4'))).toBe(2 * STEP_PIXELS);
});

test("a grand staff's brace and system line run from its top line to its bottom line", () => {
  const grand = staffRange('grand', []);

  expect(grandStaffEnds(grand)).toEqual({
    top: stepY(grand, stepOf('F5')),
    bottom: stepY(grand, stepOf('G2')),
  });
});

// Twice the area inside a closed shape; its sign says which way round the shape is drawn.
function signedArea(shape: string): number {
  const points = [...shape.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [
    Number(x),
    Number(y),
  ]);
  return points.reduce((area, [x = 0, y = 0], index) => {
    const [nextX = 0, nextY = 0] = points[(index + 1) % points.length] ?? [];
    return area + x * nextY - nextX * y;
  }, 0);
}

test('the strokes and bars of a sharp and a natural are drawn the same way round, so no hole shows where they cross', () => {
  for (const outline of [SHARP_OUTLINE, NATURAL_OUTLINE]) {
    const ways = outline
      .split('Z')
      .filter((shape) => shape.trim() !== '')
      .map((shape) => Math.sign(signedArea(shape)));
    expect(ways).toEqual([1, 1, 1, 1]);
  }
});
