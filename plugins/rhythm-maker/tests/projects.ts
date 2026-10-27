import type { Project, ProjectBlock } from '@rbs/plugin-api';

/** A project with only these blocks, and one stack at (100, 60) whose top is `t1` when there is one. */
export function makeProject(blocks: Record<string, ProjectBlock> = {}): Project {
  return {
    format: 1,
    id: 'test',
    title: 'Test',
    created: '2026-10-01T10:00:00Z',
    modified: '2026-10-01T10:00:00Z',
    app: 'test',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: blocks.t1 === undefined ? [] : [{ top: 't1', x: 100, y: 60 }],
    blocks,
  };
}
