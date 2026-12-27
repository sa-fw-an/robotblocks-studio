import { listChain } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { Box } from './read-rows';
import { listWhole } from './song-blocks';
import type { Definitions } from './song-blocks';

/** Why blocks can't become a part and still play the same. Each is a key under `cannot` in the words. */
export type Refusal = 'returns' | 'stops' | 'input' | 'pickup' | 'changesBlocks' | 'unknownBlock';

const LOOPS = ['logic.repeat', 'logic.forever', 'logic.while', 'logic.until'];
const STOP_BLOCK = 'logic.stop';
// In an action each of these means something else than in the song itself.
const REFUSED: Record<string, Refusal> = {
  'logic.return': 'returns',
  'logic.input': 'input',
  // Sheet music looks for the pickup in the Start's own stack.
  'music.pickup': 'pickup',
};
// Its blocks find other blocks by where they are.
const PROGRAM_BLOCKS = 'program-blocks.';

// A `stop` leaves the loop it is in. Outside every loop it would end the action, not the song.
function hasLooseStop(project: Project, ids: readonly BlockId[]): boolean {
  return ids.some((id) => {
    const block = project.blocks[id];
    if (block?.name === STOP_BLOCK) return true;
    if (block === undefined || LOOPS.includes(block.name)) return false;
    return Object.values(block.inside ?? {}).some((first) =>
      hasLooseStop(project, listChain(project, first)),
    );
  });
}

/** Why a box of blocks can't become a part, or undefined when the song sounds the same after it. */
export function whyNotPart(
  project: Project,
  definitions: Definitions,
  box: Box,
): Refusal | undefined {
  const all = Object.values(project.blocks);
  if (all.some(({ name }) => name.startsWith(PROGRAM_BLOCKS))) return 'changesBlocks';
  const names = listWhole(project, box.blocks).map((id) => project.blocks[id]?.name ?? '');
  if (names.some((name) => !definitions.has(name))) return 'unknownBlock';
  const refused = names.find((name) => REFUSED[name] !== undefined);
  if (refused !== undefined) return REFUSED[refused];
  return hasLooseStop(project, box.blocks) ? 'stops' : undefined;
}
