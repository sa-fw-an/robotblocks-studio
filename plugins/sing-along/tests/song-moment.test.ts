import { expect, test } from 'vitest';
import { splitLines } from '../song-lines';
import { lineNow, secondsToWait, syllableState } from '../song-moment';
import type { SongPlace } from '../song-moment';
import { joinWords } from '../song-words';
import { chooseVerses } from '../verse-turns';
import { sungNotes } from './sung-notes';

const LEAD = 0.4;

function linesOf(song: string) {
  const notes = sungNotes(song);
  return splitLines(joinWords(notes, chooseVerses(notes, 'turns')));
}

function at(heard: number, now: number, isSounding = true): SongPlace {
  return { heard, isSounding, now };
}

// Two lines: notes 0 to 3, then 4 to 6, a second each.
const TWO_LINES = linesOf('sing with me now. clap your hands');

test('the next line takes over just before it starts, once the last syllable was heard', () => {
  expect(lineNow(TWO_LINES, at(-1, 0), LEAD)).toBe(0);
  expect(lineNow(TWO_LINES, at(3, 3.5), LEAD)).toBe(0);
  expect(lineNow(TWO_LINES, at(3, 3.7), LEAD)).toBe(1);
});

test('a program held up keeps its line, whatever the time says', () => {
  expect(lineNow(TWO_LINES, at(2, 99), LEAD)).toBe(0);
});

test('a heard syllable brings its line, even when the time says it is early', () => {
  expect(lineNow(TWO_LINES, at(4, 0), LEAD)).toBe(1);
});

test('the syllable being heard is lit until its sound ends', () => {
  const syllable = TWO_LINES[0]?.words[1]?.syllables[0];
  if (syllable === undefined) throw new Error('The line has no second word');

  expect(syllableState(syllable, at(0, 0))).toBe('coming');
  expect(syllableState(syllable, at(1, 1))).toBe('lit');
  expect(syllableState(syllable, at(1, 1, false))).toBe('sung');
  expect(syllableState(syllable, at(2, 2))).toBe('sung');
});

test('a long silence counts the seconds to the next word, a short one does not', () => {
  const lines = linesOf('sing with me now _ _ _ _ _ clap _ your hands');

  expect(secondsToWait(lines, at(3, 3.5), 0)).toBeUndefined();
  expect(secondsToWait(lines, at(3, 4.2, false), 1)).toBe(5);
  expect(secondsToWait(lines, at(3, 8.9, false), 1)).toBe(1);
  expect(secondsToWait(lines, at(9, 10.2, false), 1)).toBeUndefined();
});

test('music before the first word counts down to it', () => {
  const lines = linesOf('~ ~ ~ ~ sing');

  expect(secondsToWait(lines, at(0, 0.5), 0)).toBe(4);
});
