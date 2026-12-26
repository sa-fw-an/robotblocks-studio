import { expect, test } from 'vitest';
import type { VerseChoice } from '../verse-turns';
import { chooseVerses } from '../verse-turns';
import { splitLines, textWidth, WIDEST_LINE } from '../song-lines';
import { joinWords } from '../song-words';
import { sungNotes } from './sung-notes';

function linesOf(song: string, choice: VerseChoice = 'turns') {
  const notes = sungNotes(song);
  return splitLines(joinWords(notes, chooseVerses(notes, choice)));
}

function textsOf(song: string): string[] {
  return linesOf(song).map((line) => line.text);
}

test('syllables join into words, and words into a line', () => {
  expect(textsOf('Twin- kle twin- kle lit- tle star')).toEqual(['Twinkle twinkle little star']);
});

test('a line ends with a sentence, but a very short sentence keeps the words after it', () => {
  expect(textsOf('Hey! Sing with me now. Clap your hands.')).toEqual([
    'Hey! Sing with me now.',
    'Clap your hands.',
  ]);
});

test('a line ends at a rest', () => {
  expect(textsOf('sing with me now _ clap your hands')).toEqual([
    'sing with me now',
    'clap your hands',
  ]);
});

test('a rest after each word does not make a line of each word', () => {
  expect(textsOf('oh _ my _ dear _ friend')).toEqual(['oh my dear', 'friend']);
});

test('a long silence ends even a short line', () => {
  expect(textsOf('oh _ _ my')).toEqual(['oh', 'my']);
});

test('a line with no rest and no sign breaks at a bar line, before it gets too wide', () => {
  const lines = textsOf(Array.from({ length: 40 }, () => 'lala').join(' '));

  expect(lines[0]).toBe('lala lala lala lala');
  expect(lines.join(' ').split(' ')).toHaveLength(40);
  expect(Math.max(...lines.map(textWidth))).toBeLessThanOrEqual(WIDEST_LINE);
});

test('a word is never broken, however long it is', () => {
  const word = Array.from({ length: 60 }, () => 'long-').join(' ');

  expect(textsOf(`a ${word} end`)).toEqual(['a', 'long'.repeat(60) + 'end']);
});

test('Japanese and Thai words have no space between them, Hindi and Arabic words do', () => {
  expect(textsOf('さ い た ー')).toEqual(['さいたー']);
  expect(textsOf('สวัส- ดี ชาว โลก')).toEqual(['สวัสดีชาวโลก']);
  expect(textsOf('चं- दा मा- मा')).toEqual(['चंदा मामा']);
  expect(textsOf('هيا نغني')).toEqual(['هيا نغني']);
});

test('a long Japanese song breaks into lines half as many letters long', () => {
  const lines = textsOf(Array.from({ length: 60 }, () => 'あ').join(' '));

  expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(WIDEST_LINE / 2);
});

test('an emoji is as wide as two letters, and an accent on a letter has no width', () => {
  expect(textWidth('🎵')).toBe(2);
  expect(textWidth('é'.normalize('NFD'))).toBe(1);
  expect(textWidth('123')).toBe(3);
});

test('Hindi and Arabic sentences end with signs of their own', () => {
  expect(textsOf('चंदा मामा आओ। तारे गाते हैं।')).toEqual(['चंदा मामा आओ।', 'तारे गाते हैं।']);
  expect(textsOf('هل تغني معنا؟ نعم نغني معا')).toEqual(['هل تغني معنا؟', 'نعم نغني معا']);
});

test('a syllable is held over the notes with no words after it, until a rest', () => {
  const [line] = linesOf('sun ~ ~ _ ~ moon');

  expect(line?.words[0]?.syllables[0]).toMatchObject({ from: 0, to: 2, at: 0, end: 3 });
});

test('a whole tune after the last word does not hold it', () => {
  const [line] = linesOf('sun ~ ~ ~ ~ ~ ~ ~ ~');

  expect(line?.words[0]?.syllables[0]?.to).toBe(3);
});

test('a project with no words has no lines', () => {
  expect(linesOf('~ _ ~')).toEqual([]);
});
