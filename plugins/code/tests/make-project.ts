import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';

/** A project holding these blocks, with one stack for each top block, in order. */
export function makeProject(blocks: Record<BlockId, ProjectBlock>, tops: BlockId[]): Project {
  return {
    format: 1,
    id: 'p1',
    title: 'Test',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: 40 + index * 300, y: 40 })),
    blocks,
  };
}
