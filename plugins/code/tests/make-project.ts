import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';

/** A project holding these blocks, with one stack for each top block, in order. */
export function makeProject(blocks: Record<BlockId, ProjectBlock>, tops: BlockId[]): Project {
  return {
    ...EMPTY_PROJECT,
    stacks: tops.map((top, index) => ({ top, x: 40 + index * 300, y: 40 })),
    blocks,
  };
}
