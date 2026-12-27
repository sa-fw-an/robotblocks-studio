import { useEffect } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { RunSource } from './run-source';

type LoopParts = {
  run: Pick<RunSource, 'read' | 'subscribe'>;
  announcer: Pick<Announcer, 'announce'>;
  findText: FindText;
};

/** Says that a part loops, and that the loop has ended, for those who can't see the run controls. */
export function useAnnounceLoop({ run, announcer, findText }: LoopParts): void {
  useEffect(() => {
    let wasLooping = run.read().loopedBlock !== undefined;
    return run.subscribe(() => {
      const isLooping = run.read().loopedBlock !== undefined;
      if (isLooping === wasLooping) return;
      wasLooping = isLooping;
      announcer.announce(findText(isLooping ? 'window.loopStarted' : 'window.loopEnded'));
    });
  }, [run, announcer, findText]);
}
