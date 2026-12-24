import { useState } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { RunSource } from './run-source';

type PlayParts = {
  run: Pick<RunSource, 'play'>;
  announcer: Pick<Announcer, 'announce'>;
  findText: FindText;
};

/** Play, for the Play button and the keys alike. With no Start stack it says why nothing plays, and the run controls show it.
 * It also keeps whether Slow is on. */
export function usePlay({ run, announcer, findText }: PlayParts) {
  const [hasFoundNoStart, setHasFoundNoStart] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  async function pressPlay(): Promise<void> {
    const hasStarted = await run.play();
    setHasFoundNoStart(!hasStarted);
    if (!hasStarted) announcer.announce(findText('window.noStartHint'));
  }
  return { hasFoundNoStart, pressPlay, isSlow, setIsSlow };
}

/** The one Play, and its Slow switch, that the run controls and the window's keys share. */
export type SharedPlay = ReturnType<typeof usePlay>;
