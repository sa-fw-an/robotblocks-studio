import { useEffect, useState } from 'react';
import { listBeats, playBeats } from './beats';
import type { BeatAct } from './beats';

/** The words over the film now: the caption (a text key) and whether it shows, and whether the line under the
    title shows. */
export type FilmWordsNow = {
  caption: string | undefined;
  isCaptionShown: boolean;
  isTaglineShown: boolean;
};

const NOTHING_YET: FilmWordsNow = {
  caption: undefined,
  isCaptionShown: false,
  isTaglineShown: false,
};

function nextWords(now: FilmWordsNow, act: BeatAct): FilmWordsNow {
  if (act.kind === 'caption') return { ...now, caption: act.caption, isCaptionShown: true };
  if (act.kind === 'hideCaption') return { ...now, isCaptionShown: false };
  if (act.kind === 'tagline') return { ...now, isTaglineShown: true };
  return now;
}

/** Runs the film's beats once it has started: captions come and go, the title's line shows, then `end`. */
export function useBeats(isPlaying: boolean, letterCount: number, end: () => void): FilmWordsNow {
  const [words, setWords] = useState(NOTHING_YET);
  useEffect(() => {
    if (!isPlaying) return;
    return playBeats(listBeats(letterCount), (act) => {
      if (act.kind === 'end') end();
      else setWords((now) => nextWords(now, act));
    });
    // The beats start once, with the film.
  }, [isPlaying]);
  return words;
}
