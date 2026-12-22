import type { SpecialRule } from './conversion';
import { CHORD_SPECIALS } from './custom-chord';
import { DATA_SPECIALS } from './data-blocks';
import { listen } from './event-blocks';
import { FLOW_SPECIALS } from './flow-blocks';
import { INTERVAL_SPECIALS } from './interval-blocks';
import { MEDIA_SPECIALS } from './media-blocks';
import { MUSIC_SPECIALS } from './music-specials';
import { NOTE_COUNTER_SPECIALS } from './note-counters';
import { connectBlocks, makeBlock } from './program-blocks';
import { STAGE_SPECIALS } from './stage-blocks';
import { TOOL_SPECIALS } from './tool-blocks';

/** The old blocks that need more than a plain rule, by old block name. */
export const SPECIAL_RULES: Readonly<Record<string, SpecialRule>> = {
  ...FLOW_SPECIALS,
  ...MUSIC_SPECIALS,
  ...NOTE_COUNTER_SPECIALS,
  ...STAGE_SPECIALS,
  ...MEDIA_SPECIALS,
  ...DATA_SPECIALS,
  ...INTERVAL_SPECIALS,
  ...CHORD_SPECIALS,
  ...TOOL_SPECIALS,
  listen,
  makeblock: makeBlock,
  dockblock: connectBlocks,
};
