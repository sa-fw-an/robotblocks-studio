import type { ScorePart, WrittenNote } from '../score/services';
import { lilypondString, partIdentifier, wordForNumber } from './lilypond-names';

// Under lyrics, a _ is a note that starts no new syllable.
const NO_SYLLABLE = '_';

/** How many verses are sung on a part, 0 without words. */
export function verseCount(part: ScorePart): number {
  const notes = part.measures.flatMap((measure) => measure.notes);
  return Math.max(0, ...notes.flatMap((note) => (note.lyrics ?? []).map((lyric) => lyric.verse)));
}

/** The name of a verse's words in the file, like `partOneVerseTwo`. */
function verseIdentifier(partIndex: number, verse: number): string {
  return `${partIdentifier(partIndex)}Verse${wordForNumber(verse)}`;
}

// LilyPond joins the syllables of a word with -- between them.
function syllableText(note: WrittenNote, verse: number): string {
  const lyric = note.lyrics?.find((each) => each.verse === verse);
  if (lyric === undefined) return NO_SYLLABLE;
  const isGoingOn = lyric.syllable === 'begin' || lyric.syllable === 'middle';
  return lilypondString(lyric.text) + (isGoingOn ? ' --' : '');
}

/** The words of each verse of a part: a syllable or a _ for each note head, a line for each bar. */
export function verseWords(part: ScorePart, partIndex: number): string[] {
  return Array.from({ length: verseCount(part) }, (_verse, index) => {
    const verse = index + 1;
    const bars = part.measures
      .map((measure) => measure.notes.filter((note) => note.pitches.length > 0))
      .filter((notes) => notes.length > 0)
      .map((notes) => `  ${notes.map((note) => syllableText(note, verse)).join(' ')}`);
    return [`${verseIdentifier(partIndex, verse)} = \\lyricmode {`, ...bars, '}'].join('\n');
  });
}

/** The staff's music in a named voice, so each verse lines up under it, one syllable for each note, tied and slurred too. */
export function sungMusic(partIndex: number): string {
  const identifier = partIdentifier(partIndex);
  return `\\new Voice = "${identifier}Sung" { \\set melismaBusyProperties = #'() \\${identifier} }`;
}

/** A line of words under the staff for each verse. */
export function lyricStaffs(part: ScorePart, partIndex: number): string[] {
  return Array.from({ length: verseCount(part) }, (_verse, index) => {
    const words = verseIdentifier(partIndex, index + 1);
    return `    \\new Lyrics \\lyricsto "${partIdentifier(partIndex)}Sung" \\${words}`;
  });
}
