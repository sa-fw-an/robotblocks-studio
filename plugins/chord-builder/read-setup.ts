import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from '../tools/services';
import { TONICS } from './chords';

// The tool block has 4 bars unless given a whole number from 1 to 16.
const DEFAULT_BARS = 4;
const FEWEST_BARS = 1;
const MOST_BARS = 16;

/** How many bars the tool shows: the tool block's `bars` slot, when it is a whole number from 1 to 16. */
export function readBarCount(project: Project, toolBlock: BlockId | undefined): number {
  const bars = toolBlock === undefined ? undefined : project.blocks[toolBlock]?.slots?.bars;
  const isUsable = typeof bars === 'number' && Number.isInteger(bars);
  return isUsable && bars >= FEWEST_BARS && bars <= MOST_BARS ? bars : DEFAULT_BARS;
}

/** The key of the first `set-key` block inside the tool block, when it is one of the tool's keys. */
export function readSetupTonic(setup: readonly FoundBlock[]): string | undefined {
  const setKey = setup.find((found) => found.block.name === 'music.set-key');
  const key = setKey?.block.slots?.key;
  return typeof key === 'string' && TONICS.includes(key) ? key : undefined;
}
