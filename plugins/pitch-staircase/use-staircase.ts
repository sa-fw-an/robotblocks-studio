import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { readStartingStairs } from './stair-blocks';
import type { Ratio, Stair } from './stairs';
import { addStair, hasStairAt, isInRange, nextStair } from './stairs';
import { useStairPlayer } from './use-stair-player';

// v3's ratio boxes start at 3 and 2: a click adds the stair a fifth (3/2) above.
const STARTING_RATIO: Ratio = { top: 3, bottom: 2 };

/** The staircase the tool shows: its stairs, the ratio a click uses, and the stairs it added, which Undo takes back. */
export function useStaircase({ api, toolWindow }: ToolProps) {
  const [stairs, setStairs] = useState(() => readStartingStairs(api, toolWindow.openedFrom));
  const [added, setAdded] = useState<Stair[]>([]);
  const [ratio, setRatio] = useState(STARTING_RATIO);
  const [isOutOfRange, setIsOutOfRange] = useState(false);
  const player = useStairPlayer(api);

  // v3 _dissectStair: the new stair is the clicked one times the ratio, and it plays.
  const addFrom = (from: Stair) => {
    const stair = nextStair(from, ratio);
    setIsOutOfRange(!isInRange(stair));
    if (!isInRange(stair) || hasStairAt(stairs, stair.hz)) return;
    const changed = addStair(stairs, stair);
    setStairs(changed);
    setAdded([...added, stair]);
    toolWindow.setUnsavedWork(true);
    const hertz = changed.map((each) => each.hz);
    player.play('stair', [[changed.indexOf(stair)]], hertz);
  };
  // Undo and Clear take back stairs the tool added, never the ones its blocks gave (v3 _undo).
  const takeBack = (count: number) => {
    const kept = added.slice(0, added.length - count);
    setStairs(stairs.filter((stair) => !added.includes(stair) || kept.includes(stair)));
    setAdded(kept);
  };

  return {
    stairs,
    ratio,
    setRatio,
    isOutOfRange,
    player,
    addFrom,
    addedCount: added.length,
    takeBack,
  };
}

/** Everything the staircase's buttons can read and do. */
export type Staircase = ReturnType<typeof useStaircase>;
