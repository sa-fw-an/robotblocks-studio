import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';

/** A project with only these blocks, and one stack at (100, 60) whose top is `t1` when there is one. */
export function makeProject(blocks: Record<string, ProjectBlock> = {}): Project {
  return {
    ...EMPTY_PROJECT,
    stacks: blocks.t1 === undefined ? [] : [{ top: 't1', x: 100, y: 60 }],
    blocks,
  };
}
