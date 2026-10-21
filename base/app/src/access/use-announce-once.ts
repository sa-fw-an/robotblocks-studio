import { useEffect, useRef } from 'react';
import type { Announcer, Loudness } from './announcer';

/** Says `words` through the one announcer each time `isShown` turns true. New words while it stays shown, like a new language, stay quiet (09 §13.1). */
export function useAnnounceOnce(
  isShown: boolean,
  words: string,
  announcer: Pick<Announcer, 'announce'>,
  loudness: Loudness = 'polite',
): void {
  const isHeard = useRef(false);
  useEffect(() => {
    if (!isShown) {
      isHeard.current = false;
      return;
    }
    if (isHeard.current) return;
    isHeard.current = true;
    announcer.announce(words, loudness);
  }, [isShown, words, announcer, loudness]);
}
