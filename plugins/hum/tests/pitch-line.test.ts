import { expect, test } from 'vitest';
import { drawPitchLine } from '../tools/pitch-line';
import { quiet, sing } from './made-up-voice';

function heights(path: string): number[] {
  return [...path.matchAll(/ ([\d.]+)/g)].map(([, height]) => Number(height));
}

test('a higher note draws a higher line, in a part of its own', () => {
  const { path } = drawPitchLine(sing([{ key: 48 }, { key: 55, gap: 0 }]));
  const drawn = heights(path);

  expect(path.match(/M/g)).toHaveLength(2);
  expect(drawn.at(-1)).toBeLessThan(drawn[0] ?? 0);
});

test('a steady note is drawn in the middle, even when one moment slips an octave', () => {
  const slips = (inNote: number) => (inNote > 0.19 && inNote < 0.21 ? 12 : 0);

  const { path } = drawPitchLine(sing([{ key: 48 }], { bend: slips }));

  expect(heights(path)[0]).toBe(50);
});

test('the note named is the one heard now, and none in silence', () => {
  expect(drawPitchLine(sing([{ key: 52, gap: 0 }])).semitone).toBeCloseTo(52);
  expect(drawPitchLine(sing([{ key: 52, gap: 0.5 }])).semitone).toBeUndefined();
  expect(drawPitchLine(quiet(1))).toEqual({ path: '', semitone: undefined });
});
