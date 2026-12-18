import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { restoreAdded, stairsToSave } from './saved-stairs';
import { readStartingStairs } from './stair-blocks';
import type { Ratio, Stair } from './stairs';
import { addStair, hasStairAt, isInRange, nextStair } from './stairs';
import { useStairPlayer } from './use-stair-player';

// The ratio boxes start at 3 and 2: a click adds the stair a fifth (3/2) above.
const STARTING_RATIO: Ratio = { top: 3, bottom: 2 };

// The window keeps the added stairs for its tool block, so opening it again from that block brings them back.
function useKeptStairs({ api, toolWindow }: ToolProps) {
  const [first] = useState(() => {
    const setup = readStartingStairs(api, toolWindow.openedFrom);
    const added = restoreAdded(toolWindow.savedWork, setup);
    return { added, stairs: added.reduce(addStair, setup) };
  });
  const [stairs, setStairs] = useState(first.stairs);
  const [added, setAdded] = useState<Stair[]>(first.added);
  // Only a change is kept: opening the tool is none, and only the newest 20 kept works stay.
  const keepAdded = (next: Stair[]) => {
    setAdded(next);
    toolWindow.saveWork(stairsToSave(next));
  };
  return { stairs, setStairs, added, keepAdded };
}

/** The staircase the tool shows: its stairs, the ratio a click uses, and the stairs it added, which Undo takes back. */
export function useStaircase({ api, toolWindow }: ToolProps) {
  const { stairs, setStairs, added, keepAdded } = useKeptStairs({ api, toolWindow });
  const [ratio, setRatio] = useState(STARTING_RATIO);
  const [isOutOfRange, setIsOutOfRange] = useState(false);
  const [isMade, setIsMade] = useState(false);
  const player = useStairPlayer(api);

  // The new stair is the clicked one times the ratio, and it plays.
  const addFrom = (from: Stair) => {
    const stair = nextStair(from, ratio);
    setIsOutOfRange(!isInRange(stair));
    if (!isInRange(stair) || hasStairAt(stairs, stair.hz)) return;
    const changed = addStair(stairs, stair);
    setStairs(changed);
    setIsMade(false);
    keepAdded([...added, stair]);
    toolWindow.setUnsavedWork(true);
    const hertz = changed.map((each) => each.hz);
    player.play('stair', [[changed.indexOf(stair)]], hertz);
  };
  // Undo and Clear take back stairs the tool added, never the ones its blocks gave.
  const takeBack = (count: number) => {
    const kept = added.slice(0, added.length - count);
    setStairs(stairs.filter((stair) => !added.includes(stair) || kept.includes(stair)));
    setIsMade(false);
    keepAdded(kept);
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
    isMade,
    setIsMade,
  };
}

/** Everything the staircase's buttons can read and do. */
export type Staircase = ReturnType<typeof useStaircase>;
