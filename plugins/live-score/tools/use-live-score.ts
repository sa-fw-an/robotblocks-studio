import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findScoreKeeper } from '../score-keeper';
import type { LiveScore } from '../live-score';

/** The score, and its count of changes so far: the view draws again at most once a screen frame, only after a change. */
export function useLiveScore(api: PluginApi): { score: LiveScore; changes: number } {
  const keeper = findScoreKeeper(api);
  const [changes, setChanges] = useState(keeper.changes);
  useEffect(() => {
    let frame = 0;
    const showFrame = () => {
      setChanges(keeper.changes);
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [keeper]);
  return { score: keeper.score, changes };
}
