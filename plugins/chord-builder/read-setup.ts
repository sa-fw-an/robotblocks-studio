import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from '../tools/services';
import { isMode } from './chords';
import type { Mode } from './chords';
import { isKey } from './keys';
import type { Key } from './keys';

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

/** The first `set-key` block inside the tool block: the one whose key the tool reads and writes. */
export function findSetKey(setup: readonly FoundBlock[]): FoundBlock | undefined {
  return setup.find((found) => found.block.name === 'music.set-key');
}

// Aeolian is another name for minor. A mode the tool lacks, like a pentatonic one, opens as major.
function readMode(mode: unknown): Mode {
  if (mode === 'aeolian') return 'minor';
  return isMode(mode) ? mode : 'major';
}

/** The key of the first `set-key` block inside the tool block, in its mode when the tool has it, else major. */
export function readSetupKey(setup: readonly FoundBlock[]): Key | undefined {
  const slots = findSetKey(setup)?.block.slots;
  const tonic = slots?.key;
  const mode = readMode(slots?.mode);
  return typeof tonic === 'string' && isKey(tonic, mode) ? { tonic, mode } : undefined;
}
