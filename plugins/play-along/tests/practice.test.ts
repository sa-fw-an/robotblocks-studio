import { expect, test } from 'vitest';
import {
  awaitedNotes,
  beatsToGo,
  countInTimes,
  isOver,
  makePractice,
  moveOn,
  pressKey,
  resumeTime,
  startFrom,
  takeDueSounds,
} from '../practice';
import type { Practice } from '../practice';
import { clockTimeOf } from '../song-line';
import { makeSong, noteAt, soundAt } from './make-song';

// The clock when Play is pressed. The song's first beat comes one lead and four clicks of half a second later.
const PRESSED_AT = 10;
const FIRST_BEAT = 12.1;

function press(practice: Practice, key: number, heard: number) {
  return pressKey(practice, key, heard);
}

function hear(practice: Practice, heard: number, isWaitMode = false): number {
  return moveOn(practice, { heard, now: heard }, isWaitMode);
}

function rounded(times: number[]): number[] {
  return times.map((time) => Math.round(time * 1000) / 1000);
}

// How late each note was played; undefined for one that was not.
function latesOf({ results }: Practice): (number | undefined)[] {
  return results.map((result) =>
    result?.kind === 'played' ? Math.round(result.late * 1000) / 1000 + 0 : undefined,
  );
}

test('the song starts one bar of clicks after Play, on the beat', () => {
  const practice = makePractice(makeSong([noteAt(0, 48)]), 1, PRESSED_AT);

  expect(rounded(countInTimes(practice))).toEqual([10.1, 10.6, 11.1, 11.6]);
  expect(hear(practice, FIRST_BEAT)).toBeCloseTo(0);
});

test('at half speed the clicks and the song take twice as long', () => {
  const practice = makePractice(makeSong([noteAt(0, 48), noteAt(1, 50)]), 0.5, PRESSED_AT);

  expect(countInTimes(practice)[1]).toBeCloseTo(11.1);
  expect(clockTimeOf(practice.line, 1)).toBeCloseTo(PRESSED_AT + 0.1 + 4 + 2);
});

test('the count goes 4, 3, 2, 1 and is gone at the first beat', () => {
  const practice = makePractice(makeSong([noteAt(0, 48)]), 1, PRESSED_AT);

  const counts = [10, 10.2, 10.7, 11.2, 11.7, FIRST_BEAT + 0.01].map((heard) =>
    beatsToGo(practice, hear(practice, heard)),
  );

  expect(counts).toEqual([4, 4, 3, 2, 1, 0]);
});

test('a press is judged by when it was heard, in real seconds at any speed', () => {
  for (const speed of [1, 0.5]) {
    const practice = makePractice(makeSong([noteAt(1, 48)]), speed, PRESSED_AT);
    const noteHeard = clockTimeOf(practice.line, 1);

    expect(press(practice, 48, noteHeard - 0.25)).toBeUndefined();
    expect(press(practice, 48, noteHeard + 0.15)?.key).toBe(48);

    expect(latesOf(practice)).toEqual([0.15]);
  }
});

test('the first note can be played a moment before the count-in is over', () => {
  const practice = makePractice(makeSong([noteAt(0, 48)]), 1, PRESSED_AT);

  expect(press(practice, 48, FIRST_BEAT - 0.1)?.key).toBe(48);
});

test('notes going by are missed, and a press after that plays nothing', () => {
  const practice = makePractice(makeSong([noteAt(0, 48), noteAt(1, 50)]), 1, PRESSED_AT);

  hear(practice, FIRST_BEAT + 0.3);

  expect(practice.results).toEqual([{ kind: 'missed' }, undefined]);
  expect(press(practice, 48, FIRST_BEAT + 0.3)).toBeUndefined();
});

test('each sound is booked once, for its own time, a little ahead', () => {
  const song = makeSong([noteAt(0, 48)], [soundAt(0), soundAt(0.5), soundAt(5)]);
  const practice = makePractice(song, 1, PRESSED_AT);

  expect(takeDueSounds(practice, PRESSED_AT, false)).toEqual([]);
  const due = takeDueSounds(practice, FIRST_BEAT + 0.26, false);

  expect(rounded(due.map(({ at }) => at))).toEqual([12.1, 12.6]);
  expect(takeDueSounds(practice, FIRST_BEAT + 0.26, false)).toEqual([]);
});

test('after the computer slept, the sounds it slept through are left out', () => {
  const sounds = Array.from({ length: 100 }, (_sound, index) => soundAt(index));
  const practice = makePractice(makeSong([noteAt(0, 48, 100)], sounds), 1, PRESSED_AT);

  const due = takeDueSounds(practice, FIRST_BEAT + 60, false);

  expect(due.map(({ sound }) => sound.at)).toEqual([60]);
});

test('going on after a pause counts in again and books only what comes after', () => {
  const song = makeSong([noteAt(0, 48), noteAt(3, 50)], [soundAt(0), soundAt(3)]);
  const practice = makePractice(song, 1, PRESSED_AT);
  press(practice, 48, FIRST_BEAT);

  startFrom(practice, 2.5, 1, 50);

  expect(hear(practice, 50)).toBeCloseTo(0.5);
  expect(latesOf(practice)).toEqual([0, undefined]);
  expect(takeDueSounds(practice, 52.7, false).map(({ sound }) => sound.at)).toEqual([3]);
});

test('a song that waits stands still at a note until its key is pressed', () => {
  const song = makeSong([noteAt(0, 48), noteAt(1, 50)], [soundAt(0), soundAt(0.5), soundAt(1)]);
  const practice = makePractice(song, 1, PRESSED_AT);
  expect(takeDueSounds(practice, FIRST_BEAT, true)).toEqual([]);

  expect(hear(practice, FIRST_BEAT + 0.01, true)).toBe(0);
  expect(hear(practice, FIRST_BEAT + 9, true)).toBe(0);
  expect(awaitedNotes(practice).map(({ key }) => key)).toEqual([48]);
  expect(press(practice, 50, FIRST_BEAT + 9)).toBeUndefined();
  expect(press(practice, 48, FIRST_BEAT + 9.01)?.key).toBe(48);
  hear(practice, FIRST_BEAT + 9.02, true);

  expect(awaitedNotes(practice)).toEqual([]);
  const due = takeDueSounds(practice, FIRST_BEAT + 9.3, true);
  expect(due.map(({ sound }) => sound.at)).toEqual([0, 0.5]);
  expect(due[0]?.at).toBeCloseTo(FIRST_BEAT + 9.04);
});

test('a song that waits, waits for every key of a chord, even one written a moment apart', () => {
  const practice = makePractice(makeSong([noteAt(0, 48), noteAt(0.02, 52)]), 1, PRESSED_AT);
  hear(practice, FIRST_BEAT + 0.01, true);
  press(practice, 48, FIRST_BEAT + 1);

  hear(practice, FIRST_BEAT + 2, true);

  expect(awaitedNotes(practice).map(({ key }) => key)).toEqual([52]);
  expect(press(practice, 52, FIRST_BEAT + 2)?.key).toBe(52);
});

test('a key pressed just before its note keeps a waiting song from stopping at all', () => {
  const practice = makePractice(makeSong([noteAt(1, 48), noteAt(3, 50)]), 1, PRESSED_AT);
  hear(practice, FIRST_BEAT + 0.8, true);

  press(practice, 48, FIRST_BEAT + 0.9);

  expect(hear(practice, FIRST_BEAT + 1.5, true)).toBeCloseTo(1.5);
});

test('waiting remembers how long the key took', () => {
  const practice = makePractice(makeSong([noteAt(0, 48)]), 1, PRESSED_AT);
  hear(practice, FIRST_BEAT, true);

  press(practice, 48, FIRST_BEAT + 5);

  expect(latesOf(practice)).toEqual([5]);
});

test('turning waiting off while the song stands still lets it go on from there', () => {
  const practice = makePractice(makeSong([noteAt(0, 48), noteAt(1, 50)]), 1, PRESSED_AT);
  hear(practice, FIRST_BEAT, true);
  hear(practice, FIRST_BEAT + 20, true);

  expect(hear(practice, FIRST_BEAT + 20.01, false)).toBeCloseTo(0);

  expect(hear(practice, FIRST_BEAT + 20.53, false)).toBeCloseTo(0.5);
  expect(practice.results).toEqual([{ kind: 'missed' }, undefined]);
});

test('the song is over when its last note was played or missed and heard to its end', () => {
  const practice = makePractice(makeSong([noteAt(0, 48, 2)]), 1, PRESSED_AT);

  expect(isOver(practice, 2)).toBe(false);
  press(practice, 48, FIRST_BEAT);

  expect(isOver(practice, 1.9)).toBe(false);
  expect(isOver(practice, 2)).toBe(true);
});

test('after a pause the song goes on from the note that was sounding if it could still be played', () => {
  const practice = makePractice(makeSong([noteAt(1, 48), noteAt(3, 50)]), 1, PRESSED_AT);

  expect(resumeTime(practice, -1)).toBe(0);
  expect(resumeTime(practice, 1.1)).toBe(1);
  press(practice, 48, clockTimeOf(practice.line, 1));
  expect(resumeTime(practice, 1.1)).toBe(1.1);
});
