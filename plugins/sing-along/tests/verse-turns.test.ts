import { expect, test } from 'vitest';
import type { SungNote } from '../../score/services';
import type { VerseChoice } from '../verse-turns';
import { chooseVerses, countVerses } from '../verse-turns';
import { sungNotes } from './sung-notes';

function sungWords(notes: readonly SungNote[], choice: VerseChoice = 'turns'): string {
  return [...chooseVerses(notes, choice).values()].map((lyric) => lyric.text).join(' ');
}

// The same blocks played again, as in a repeat block.
function playedTimes(times: number, song: string): SungNote[] {
  return Array.from({ length: times }, () => sungNotes(song)).flat();
}

test('a repeat block sings the first verse, then the second, then the first again', () => {
  expect(sungWords(playedTimes(3, 'red/blue sun/sky'))).toBe('red sun blue sky red sun');
});

test('a song played once sings its first verse', () => {
  expect(sungWords(sungNotes('red/blue sun/sky'))).toBe('red sun');
});

test('a chorus with one verse is sung every time', () => {
  expect(sungWords(playedTimes(2, 'red/blue sun/sky la la'))).toBe('red sun la la blue sky la la');
});

test('a repeat written out, as a song from a file has it, sings its second verse the second time', () => {
  const part = 'red/blue sun/sky up/down high/low now/then';

  expect(sungWords(sungNotes(`${part} ${part}`))).toBe(
    'red sun up high now blue sky down low then',
  );
});

test('words that come again inside a verse do not change the verse', () => {
  expect(sungWords(sungNotes('row/hop row/hop row/hop your/my boat/bus'))).toBe(
    'row row row your boat',
  );
});

test('a note with no words in a verse is silent there, first or second', () => {
  const song = 'red/blue a sun/sky .../oh end/stop';

  expect(sungWords(playedTimes(2, song))).toBe('red a sun end blue sky oh stop');
});

test('one chosen verse is sung every time, and the chorus stays', () => {
  expect(sungWords(playedTimes(2, 'red/blue la la'), 2)).toBe('blue la la blue la la');
});

test('the number of verses is the most any note has', () => {
  expect(countVerses(sungNotes('a b/c d/e/f ~'))).toBe(3);
  expect(countVerses([])).toBe(1);
});
