import { docksOf } from './conversion';
import type { SpecialRule } from './conversion';
import { DATA_SPECIALS } from './data-blocks';
import { listen } from './event-blocks';
import { FLOW_SPECIALS } from './flow-blocks';
import { MEDIA_SPECIALS } from './media-blocks';
import { MUSIC_SPECIALS } from './music-specials';
import { roundToNearest } from './nearest-whole';
import { connectBlocks, makeBlock } from './program-blocks';
import { STAGE_SPECIALS } from './stage-blocks';

// The old blocks that save the drawing or the score to a file while running: their file name, then
// the next block. Here saving is in the Export menu, so they are left out and the blocks below move up.
const leaveOutSave: SpecialRule = (conversion, block) => {
  conversion.leftOut.add(block.name);
  return { id: undefined, nextDock: docksOf(block)[1] ?? null };
};

/** The old blocks that need more than a plain rule, by old block name. */
export const SPECIAL_RULES: Readonly<Record<string, SpecialRule>> = {
  savesvg: leaveOutSave,
  savelilypond: leaveOutSave,
  saveabc: leaveOutSave,
  ...FLOW_SPECIALS,
  ...MUSIC_SPECIALS,
  ...STAGE_SPECIALS,
  ...MEDIA_SPECIALS,
  ...DATA_SPECIALS,
  listen,
  makeblock: makeBlock,
  dockblock: connectBlocks,
  int: roundToNearest,
};
