import { expect, test } from 'vitest';
import type { HeardNote } from '../listen/round-to-keys';
import { findTempo, tempoToWrite } from '../tune/find-tempo';
import { snapLengths } from '../tune/snap-lengths';

const HOLD = 0.85;

/** Notes of these lengths in quarter notes, held for most of each. A negative length is a rest. */
function heard(lengths: readonly number[], bpm: number, late: readonly number[] = []): HeardNote[] {
  const beat = 60 / bpm;
  const notes: HeardNote[] = [];
  let at = 1;
  lengths.forEach((length, index) => {
    const start = at + (late[index] ?? 0);
    if (length > 0) notes.push({ start, end: at + length * beat * HOLD, semitone: 48 });
    at += Math.abs(length) * beat;
  });
  return notes;
}

function lengthsAt(notes: readonly HeardNote[], bpm: number): number[] {
  return snapLengths(notes, bpm).map(({ semitone, sixteenths }) =>
    semitone === undefined ? -sixteenths / 4 : sixteenths / 4,
  );
}

test('quarters, halves, eighths and a dotted quarter come out as they were hummed', () => {
  const lengths = [1, 1, 0.5, 0.5, 1.5, 0.5, 2];

  expect(lengthsAt(heard(lengths, 90), 90)).toEqual(lengths);
});

test('notes a little early or late still land on the beat, and the lateness never adds up', () => {
  const lengths = [1, 1, 1, 1, 1, 1, 1, 2];
  const late = [0.05, -0.04, 0.06, 0.03, -0.05, 0.04, -0.06, 0];

  expect(lengthsAt(heard(lengths, 90, late), 90)).toEqual(lengths);
});

test('two quick notes are sixteenths', () => {
  const lengths = [1, 0.25, 0.25, 0.5, 1];

  expect(lengthsAt(heard(lengths, 90), 90)).toEqual(lengths);
});

test('a silence of a beat is a rest, and a breath is not', () => {
  expect(lengthsAt(heard([1, 1, -1, 1, 1], 90), 90)).toEqual([1, 1, -1, 1, 1]);

  const withBreath = heard([1, 1, 1, 1], 90).map((note, index) =>
    index === 1 ? { ...note, end: note.end - 0.2 } : note,
  );
  expect(lengthsAt(withBreath, 90)).toEqual([1, 1, 1, 1]);
});

test('one single note gets a length, and no notes give none', () => {
  expect(lengthsAt(heard([1], 90), 90)).toEqual([1]);
  expect(snapLengths([], 90)).toEqual([]);
});

test('someone who hums at their own speed gets that tempo, or one twice as fast', () => {
  const lengths = [1, 1, 0.5, 0.5, 1, 1, 1, 0.5, 0.5, 2];

  expect(findTempo(heard(lengths, 120), 90)).toBeCloseTo(120, -1);
  // At 140 each note is written twice as long, which sounds the same.
  expect([70, 140]).toContain(findTempo(heard(lengths, 70), 90));
});

test('too few notes to find a beat in keep the tempo there is', () => {
  expect(findTempo(heard([1, 1, 1], 130), 90)).toBe(90);
});

test('a tune hummed along to the beat is written at that tempo, another at its own', () => {
  expect(tempoToWrite(93, 90)).toBe(90);
  expect(tempoToWrite(120, 90)).toBe(120);
});
