import type { ScoreLyric, SungNote } from '../score/services';

/** A part of a word sung on one note, and on the notes held after it: their first and last places in the thread's notes. */
export type SongSyllable = { text: string; from: number; to: number; at: number; end: number };

/** A whole word, joined from its syllables. */
export type SongWord = { syllables: SongSyllable[]; verse: number; isBarStart: boolean };

// Notes closer than this are played one right after the other.
const TOUCHING_SECONDS = 0.02;
// A syllable is held over the notes with no words after it, but not over a whole tune.
const MOST_HELD_SECONDS = 4;

// The scripts written with no space between words.
const NO_SPACE_LETTER =
  '[\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}\\p{scx=Thai}\\p{scx=Lao}\\p{scx=Khmer}\\p{scx=Myanmar}]';
const ENDS_WITH_NO_SPACE = new RegExp(`${NO_SPACE_LETTER}$`, 'u');
const STARTS_WITH_NO_SPACE = new RegExp(`^${NO_SPACE_LETTER}`, 'u');

function isHeldOver(syllable: SongSyllable, note: SungNote): boolean {
  return (
    !note.isRest &&
    note.at - syllable.end < TOUCHING_SECONDS &&
    note.at - syllable.at < MOST_HELD_SECONDS
  );
}

/** Joins the syllables sung on a thread's notes into words. */
export function joinWords(
  notes: readonly SungNote[],
  chosen: ReadonlyMap<SungNote, ScoreLyric>,
): SongWord[] {
  const words: SongWord[] = [];
  let isWordGoingOn = false;
  notes.forEach((note, place) => {
    const lyric = chosen.get(note);
    const word = words.at(-1);
    const end = note.at + note.seconds;
    if (lyric === undefined) {
      const last = word?.syllables.at(-1);
      if (last !== undefined && isHeldOver(last, note)) Object.assign(last, { to: place, end });
      return;
    }
    const syllable = { text: lyric.text, from: place, to: place, at: note.at, end };
    if (isWordGoingOn && word?.verse === lyric.verse) word.syllables.push(syllable);
    else {
      words.push({ syllables: [syllable], verse: lyric.verse, isBarStart: note.isBarStart });
    }
    isWordGoingOn = lyric.syllable === 'begin' || lyric.syllable === 'middle';
  });
  return words;
}

export function wordText(word: SongWord): string {
  return word.syllables.map((syllable) => syllable.text).join('');
}

/** What goes between two words: a space, or nothing in Japanese, Chinese, Thai and other scripts with none. */
export function spaceBetween(before: SongWord, after: SongWord): string {
  const hasNoSpace =
    ENDS_WITH_NO_SPACE.test(wordText(before)) && STARTS_WITH_NO_SPACE.test(wordText(after));
  return hasNoSpace ? '' : ' ';
}
