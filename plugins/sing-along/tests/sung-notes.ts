import type { ScoreLyric, SungNote } from '../../score/services';

const NOTE: Omit<SungNote, 'block' | 'at' | 'lyrics' | 'verseCount'> = {
  thread: 1,
  stack: 's1',
  name: '',
  seconds: 1,
  isRest: false,
  isBarStart: false,
};

function lyricOf(text: string, index: number): ScoreLyric[] {
  if (text === '...') return [];
  const isGoingOn = text.endsWith('-');
  const syllable = isGoingOn ? 'begin' : 'single';
  return [{ verse: index + 1, text: isGoingOn ? text.slice(0, -1) : text, syllable }];
}

/** One note a second for each part of `song`: words, `_` for a rest, `~` for a note with no words, and verses as `sun/moon`. */
export function sungNotes(song: string): SungNote[] {
  return song.split(' ').map((part, index) => {
    const lines = part === '_' || part === '~' ? [] : part.split('/');
    return {
      ...NOTE,
      block: `n${String(index)}`,
      at: index,
      isRest: part === '_',
      isBarStart: index % 4 === 0,
      lyrics: lines.flatMap(lyricOf),
      verseCount: lines.length,
    };
  });
}
