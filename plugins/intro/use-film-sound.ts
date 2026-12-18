import { useEffect, useState } from 'react';
import { listFilmSounds } from './film-sounds';
import { playFilmSounds } from './sound-player';

/** The film's Sound switch, off at first. On plays the sounds still to come, from when the film has
    started, so a press while the film still loads is kept; off stops them. */
export function useFilmSound(startedAt: number | undefined, letterCount: number) {
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    if (!isOn || startedAt === undefined) return;
    return playFilmSounds(listFilmSounds(letterCount), performance.now() - startedAt);
  }, [isOn, startedAt, letterCount]);
  function toggle(): void {
    setIsOn((wasOn) => !wasOn);
  }
  return { isOn, toggle };
}
