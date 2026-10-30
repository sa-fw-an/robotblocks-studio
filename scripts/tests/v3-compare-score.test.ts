import { expect, test } from 'vitest';
import type { ExampleRecord, HeardNote } from '../v3-compare/example-record.ts';
import { scoreExample } from '../v3-compare/example-score.ts';
import { matchNotes } from '../v3-compare/note-match.ts';

const SOL = 392;
const LA = 440;

function melody(hzList: number[], secondsApart: number): HeardNote[] {
  return hzList.map((hz, index) => ({
    at: index * secondsApart,
    hz,
    length: 0.25,
    instrument: 'piano',
    voice: '1',
  }));
}

test('a v3 run that falls a little further behind each note still matches every note', () => {
  const ours = melody([SOL, LA, SOL, LA, SOL], 0.25);
  const v3 = melody([SOL, LA, SOL, LA, SOL], 0.27);

  const match = matchNotes(v3, ours);

  expect(match.matched).toBe(5);
  expect(match.medianGapMs).toBeCloseTo(20);
});

test('a note at another pitch has no partner, and the first difference names it', () => {
  const match = matchNotes(melody([SOL, LA, SOL], 0.25), melody([SOL, SOL, SOL], 0.25));

  expect(match.matched).toBe(2);
  expect(match.firstDifference).toBe(
    'v3 0.25 s 440.0 Hz piano 0.250 s / ours 0.25 s 392.0 Hz piano 0.250 s',
  );
});

function printing(printed: string[], isFinished: boolean): ExampleRecord {
  return { notes: [], printed, errors: [], turtles: [], isFinished, endTime: 20 };
}

test('when v3 runs out of time, the lines ours printed after it stopped are not a difference', () => {
  const scored = scoreExample({
    v3: printing(['one', 'two'], false),
    ours: printing(['one', 'two', 'three'], true),
    pictures: { v3Ink: 0, oursInk: 0, shapeShare: 0, v3OnlyShare: 0, colorShare: 0 },
    needsInput: false,
  });

  expect(scored.printed).toBe('same');
});
