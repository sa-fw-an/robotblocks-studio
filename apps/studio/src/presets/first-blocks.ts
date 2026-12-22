import { pluginOfName } from '@rbs/plugin-api';
import type { FirstBlocks } from '@rbs/app/storage';
import art from './first-blocks/art.json' with { type: 'json' };
import music from './first-blocks/music.json' with { type: 'json' };
import starter from './first-blocks/starter.json' with { type: 'json' };

// The presets with first blocks of their own.
const FIRST_BLOCKS: Readonly<Record<string, FirstBlocks>> = { starter, music, art };
// Tried in this order for any other preset, or when a plugin the preset's own blocks need is off.
const FOR_ANY_PRESET: readonly FirstBlocks[] = [music, art];

function pluginsOf({ blocks }: FirstBlocks): string[] {
  return Object.values(blocks).map((block) => pluginOfName(block.name));
}

/** The first blocks for this preset whose plugins are all on, or nothing when none fits. */
export function findFirstBlocks(
  presetId: string,
  pluginsOn: readonly string[],
): FirstBlocks | undefined {
  const own = FIRST_BLOCKS[presetId];
  const candidates = own === undefined ? FOR_ANY_PRESET : [own, ...FOR_ANY_PRESET];
  return candidates.find((candidate) =>
    pluginsOf(candidate).every((plugin) => pluginsOn.includes(plugin)),
  );
}
