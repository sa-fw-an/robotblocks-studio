import { spaceBetween, wordText } from './song-words';
import type { SongWord } from './song-words';

/** One line of the song on the screen. `width` is about how many letters wide it is. */
export type SongLine = { words: SongWord[]; text: string; width: number; at: number; end: number };

/** The widest a line gets, counted in letters. One long word may be wider. */
export const WIDEST_LINE = 36;
// A line this wide may end at a rest or the end of a sentence; a narrower one goes on, or every word might be a line.
const NARROW_LINE = 9;
// A silence this long always ends a line.
const LONG_SILENCE_SECONDS = 2;
const REST_SECONDS = 0.3;

const SENTENCE_END = /[.!?…।॥。！？؟۔]["'”’»)]*$/u;
const PHRASE_END = /[,;:、，；：،؛—–]["'”’»)]*$/u;

// How good a place to end a line is, best first.
const AFTER_SENTENCE = 4;
const AFTER_REST = 3;
const AFTER_PHRASE = 2;
const AT_BAR_LINE = 1;
const INSIDE_BAR = 0;

const NO_WIDTH = /\p{M}|\u200d|\ufe0f/u;
const WIDE =
  /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}\p{Extended_Pictographic}]/u;

/** How wide words are drawn, about, counted in letters: a Chinese character or a picture is as wide as two. */
export function textWidth(text: string): number {
  let width = 0;
  for (const character of text) {
    if (NO_WIDTH.test(character)) continue;
    width += WIDE.test(character) ? 2 : 1;
  }
  return width;
}

function startOf(word: SongWord): number {
  return word.syllables[0]?.at ?? 0;
}

function endOf(word: SongWord): number {
  return word.syllables.at(-1)?.end ?? 0;
}

function placeAfter(word: SongWord, next: SongWord): number {
  const text = wordText(word);
  if (SENTENCE_END.test(text)) return AFTER_SENTENCE;
  if (startOf(next) - endOf(word) >= REST_SECONDS) return AFTER_REST;
  if (PHRASE_END.test(text)) return AFTER_PHRASE;
  return next.isBarStart ? AT_BAR_LINE : INSIDE_BAR;
}

function lineText(words: readonly SongWord[]): string {
  return words
    .map((word, index) => {
      const before = words[index - 1];
      return (before === undefined ? '' : spaceBetween(before, word)) + wordText(word);
    })
    .join('');
}

function makeLine(words: SongWord[]): SongLine {
  const [first] = words;
  const last = words.at(-1);
  const text = lineText(words);
  return {
    words,
    text,
    width: textWidth(text),
    at: first === undefined ? 0 : startOf(first),
    end: last === undefined ? 0 : endOf(last),
  };
}

function isLineOver(words: readonly SongWord[], next: SongWord): boolean {
  const last = words.at(-1);
  if (last === undefined) return false;
  if (startOf(next) - endOf(last) >= LONG_SILENCE_SECONDS) return true;
  const width = textWidth(lineText(words));
  const place = placeAfter(last, next);
  if (place === AFTER_PHRASE) return width >= WIDEST_LINE / 2;
  return place > AFTER_PHRASE && width >= NARROW_LINE;
}

// How many words of a line that got too wide stay on it: up to the best place, the later the better.
function wordsToKeep(words: readonly SongWord[]): number {
  let best = words.length - 1;
  let bestPlace = INSIDE_BAR;
  for (let count = words.length - 1; count > 0; count -= 1) {
    const last = words[count - 1];
    const next = words[count];
    if (last === undefined || next === undefined) break;
    if (textWidth(lineText(words.slice(0, count))) < NARROW_LINE) break;
    const place = placeAfter(last, next);
    if (place > bestPlace) {
      best = count;
      bestPlace = place;
    }
  }
  return best;
}

/** Splits the words into lines that are easy to sing: they end with a sentence, a rest, a phrase or a bar, never inside a word. */
export function splitLines(words: readonly SongWord[]): SongLine[] {
  const lines: SongLine[] = [];
  let line: SongWord[] = [];
  for (const word of words) {
    if (isLineOver(line, word)) {
      lines.push(makeLine(line));
      line = [];
    }
    line.push(word);
    while (line.length > 1 && textWidth(lineText(line)) > WIDEST_LINE) {
      lines.push(makeLine(line.splice(0, wordsToKeep(line))));
    }
  }
  if (line.length > 0) lines.push(makeLine(line));
  return lines;
}
