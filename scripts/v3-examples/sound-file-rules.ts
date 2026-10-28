import type { BlockRule } from './v3-block-table.ts';

/** v3's sound file blocks that a plain rule turns into ours, by v3 name. Its customsample is in sound-file-blocks.ts. */
export const SOUND_FILE_RULES: Record<string, BlockRule> = {
  stopplayback: { name: 'media.stop-sound-file' },
};
