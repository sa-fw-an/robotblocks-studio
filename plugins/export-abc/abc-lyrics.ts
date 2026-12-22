import type { ScoreLyric, ScoreMeasure, WrittenNote } from '../score/services';

// These have a meaning in a `w:` line and ABC gives no way to write them plainly, so their full-width twins stand in.
const FULL_WIDTH: Record<string, string> = {
  '*': '＊',
  _: '＿',
  '|': '｜',
  '~': '～',
  '%': '％',
  '\\': '＼',
};
const NO_SYLLABLE = '*';

// A space inside a syllable is written ~, and a hyphen in the word itself \-.
function syllableText(lyric: ScoreLyric): string {
  const isGoingOn = lyric.syllable === 'begin' || lyric.syllable === 'middle';
  const text = lyric.text
    .replace(/[*_|~%\\]/g, (sign) => FULL_WIDTH[sign] ?? sign)
    .replace(/-/g, '\\-')
    .replace(/\s+/g, '~');
  return isGoingOn ? `${text}-` : text;
}

function isSung(note: WrittenNote): boolean {
  return note.pitches.length > 0;
}

// Each note takes the next syllable; rests take none. A syllable ending in - runs straight into the next.
function lyricLine(notes: readonly WrittenNote[], verse: number): string {
  const syllables = notes.map((note) => {
    const lyric = note.lyrics?.find((each) => each.verse === verse);
    return lyric === undefined ? NO_SYLLABLE : syllableText(lyric);
  });
  const line = syllables.reduce((before, syllable) =>
    before.endsWith('-') && !before.endsWith('\\-') ? before + syllable : `${before} ${syllable}`,
  );
  return `w: ${line}`;
}

/** The `w:` lines under one line of music: one for each verse up to the last one sung there, or none without words. */
export function lyricLines(measures: readonly ScoreMeasure[]): string[] {
  const notes = measures.flatMap((measure) => measure.notes).filter(isSung);
  const verses = notes.flatMap((note) => (note.lyrics ?? []).map((lyric) => lyric.verse));
  const verseCount = Math.max(0, ...verses);
  return Array.from({ length: verseCount }, (_verse, index) => lyricLine(notes, index + 1));
}
