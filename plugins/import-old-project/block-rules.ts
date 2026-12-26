import { ART_RULES } from './art-rules';
import type { BlockRule } from './block-rule';
import { LOGIC_RULES } from './logic-rules';
import { lookUp } from './look-up';
import { MORE_RULES } from './more-rules';
import { MUSIC_RULES } from './music-rules';
import { SOUND_RULES } from './sound-rules';

/** Every old block that becomes ours by a plain rule, by its old name. */
export const BLOCK_RULES: Readonly<Record<string, BlockRule>> = {
  ...LOGIC_RULES,
  ...ART_RULES,
  ...MUSIC_RULES,
  ...SOUND_RULES,
  ...MORE_RULES,
};

/** The plain rule that turns this old block into ours, if it has one. */
export function ruleFor(oldName: string): BlockRule | undefined {
  return lookUp(BLOCK_RULES, oldName);
}
