import { expect, test } from 'vitest';
import { hearNotes } from '../listen/hear-notes';
import type { VoiceMoment } from '../../sound/services';
import { TUNE, TUNE_NOTES, hertz, quiet, sing } from './made-up-voice';

function keysOf(moments: readonly VoiceMoment[]): number[] {
  return hearNotes(moments).map(({ semitone }) => semitone);
}

test('a plain tune comes out note by note, with a repeated note as two', () => {
  expect(keysOf(sing(TUNE_NOTES))).toEqual(TUNE);
});

test('each note keeps when it started and ended', () => {
  const [first, second] = hearNotes(sing([{ key: 48 }, { key: 52, seconds: 0.3 }]));

  expect(first?.start).toBeCloseTo(0.4);
  expect(first?.end).toBeCloseTo(1);
  expect(second?.start).toBeCloseTo(1.06);
  expect(second?.end).toBeCloseTo(1.36);
});

test('a wobbling voice (vibrato) makes no extra notes', () => {
  const wobble = (inNote: number) => 0.6 * Math.sin(2 * Math.PI * 5.5 * inNote);

  expect(keysOf(sing(TUNE_NOTES, { bend: wobble }))).toEqual(TUNE);
});

test('a slide up into each note makes no extra notes', () => {
  const slideIn = (inNote: number) => (inNote < 0.1 ? -3 * (1 - inNote / 0.1) : 0);

  expect(keysOf(sing(TUNE_NOTES, { bend: slideIn }))).toEqual(TUNE);
});

test('notes that slide into each other with no gap are still told apart', () => {
  const joined = [48, 50, 52, 53, 55].map((key) => ({ key, gap: 0 }));

  expect(keysOf(sing(joined))).toEqual([48, 50, 52, 53, 55]);
});

test('someone flat all the way, even by a third of a semitone, gets the notes they meant', () => {
  expect(keysOf(sing(TUNE_NOTES, { bend: () => -0.35 }))).toEqual(TUNE);
});

test('someone who slowly goes flat gets the notes they meant', () => {
  const longTune = [...TUNE_NOTES, ...TUNE_NOTES, ...TUNE_NOTES];
  const sinking = (_inNote: number, inTune: number) => -0.05 * inTune;

  expect(keysOf(sing(longTune, { bend: sinking }))).toEqual([...TUNE, ...TUNE, ...TUNE]);
});

test('a short jump to the octave is a slip of the pitch finder, but a real octave leap is two notes', () => {
  const slips = (inNote: number) => (inNote > 0.19 && inNote < 0.35 ? 12 : 0);

  expect(keysOf(sing(TUNE_NOTES, { bend: slips }))).toEqual(TUNE);
  expect(
    keysOf(
      sing([
        { key: 48, gap: 0 },
        { key: 60, gap: 0 },
      ]),
    ),
  ).toEqual([48, 60]);
});

test('"da da" on one pitch with no silence between is two notes', () => {
  const softStart = (inNote: number) => (inNote < 0.06 ? 0.3 : 1);
  const notes = [48, 48, 48].map((key) => ({ key, gap: 0 }));

  expect(keysOf(sing(notes, { loudness: softStart }))).toEqual([48, 48, 48]);
});

test('a loud burst at both ends of a note does not cut it in two', () => {
  const bursts = (inNote: number) => (inNote < 0.02 || inNote > 0.27 ? 2.2 : 1);
  const [note, ...others] = hearNotes(sing([{ key: 53, seconds: 0.3 }], { loudness: bursts }));

  expect(others).toEqual([]);
  expect(note?.semitone).toBe(53);
});

test('a whistle and a deep voice are heard too', () => {
  for (const shift of [36, -20]) {
    const moved = TUNE_NOTES.map(({ key }) => ({ key: key + shift }));
    expect(keysOf(sing(moved))).toEqual(TUNE.map((key) => key + shift));
  }
});

test('a steady hum in the room, much quieter than the voice, is not a note', () => {
  const withFan = sing([{ key: 48, gap: 0.6 }, { key: 52 }]).map((moment) =>
    moment.hz === 0 ? { ...moment, level: 0.01, hz: 118 } : moment,
  );

  expect(keysOf(withFan)).toEqual([48, 52]);
});

test('a click, a cough and a hiss that jumps about are not notes', () => {
  const click = sing([{ key: 60, seconds: 0.04 }]);
  const hiss = quiet(1).map((moment, index) => {
    return { ...moment, level: 0.1, hz: hertz(40 + ((index * 17) % 31)) };
  });

  expect(hearNotes(click)).toEqual([]);
  expect(hearNotes(hiss)).toEqual([]);
});

test('silence, and nothing at all, give no notes', () => {
  expect(hearNotes(quiet(3))).toEqual([]);
  expect(hearNotes([])).toEqual([]);
});

test('three minutes of humming are read in well under two seconds', () => {
  const long = Array.from({ length: 270 }, (_unused, index) => ({
    key: TUNE[index % TUNE.length] ?? 48,
  }));
  const moments = sing(long);

  const startedAt = performance.now();
  expect(hearNotes(moments)).toHaveLength(270);
  expect(performance.now() - startedAt).toBeLessThan(2000);
});
