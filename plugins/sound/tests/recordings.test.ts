import { expect, test } from 'vitest';
import { noteToHz, pickRecording, silentStart } from '../recordings';

const MANDOLIN = [
  { url: 'a4.mp3', note: 'A4' },
  { url: 'a5.mp3', note: 'A5' },
  { url: 'a6.mp3', note: 'A6' },
];

test('a note name gives its equal-temperament pitch, with A4 at 440 Hz', () => {
  expect(noteToHz('A4')).toBe(440);
  expect(noteToHz('A5')).toBe(880);
  expect(noteToHz('C4')).toBeCloseTo(261.63, 2);
  expect(noteToHz('F#5')).toBeCloseTo(739.99, 2);
  expect(noteToHz('D4')).toBeCloseTo(293.66, 2);
});

test('a name that is not a note is refused', () => {
  expect(() => noteToHz('H2')).toThrow('"H2" is not a note name');
});

test('each pitch plays the nearest recording, like the mandolin with three', () => {
  expect(pickRecording(MANDOLIN, 440).url).toBe('a4.mp3');
  expect(pickRecording(MANDOLIN, 1000).url).toBe('a5.mp3');
  expect(pickRecording(MANDOLIN, 1500).url).toBe('a6.mp3');
  expect(pickRecording(MANDOLIN, 65).url).toBe('a4.mp3');
});

test('the picked recording carries the pitch it was made at', () => {
  expect(pickRecording(MANDOLIN, 1000)).toEqual({ url: 'a5.mp3', recordedHz: 880 });
});

test('a recording tuned up by 1200 cents counts as made an octave lower, so it plays an octave higher', () => {
  const tuned = [{ url: 'voice.webm', note: 'A4', cents: 1200 }];

  expect(pickRecording(tuned, 440).recordedHz).toBe(220);
});

test('the silent start of a recording ends where any channel first makes a sound', () => {
  const left = Float32Array.from([0, 0, 0, 0.3]);
  const right = Float32Array.from([0, 0.0005, 0.2, 0]);

  expect(silentStart([left, right])).toBe(2);
});

test('a recording that never makes a sound is silent all the way', () => {
  expect(silentStart([new Float32Array(4)])).toBe(4);
});
