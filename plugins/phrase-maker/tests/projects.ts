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

/** A Phrase Maker block `t1` holding these blocks, `b1`, `b2`… in order. */
export function makeToolProject(inside: ProjectBlock[]): Project {
  const blocks: Record<string, ProjectBlock> = { t1: { name: 'phrase-maker.phrase-maker' } };
  inside.forEach((block, index) => {
    const next = index + 1 < inside.length ? { next: `b${index + 2}` } : {};
    blocks[`b${index + 1}`] = { ...block, ...next };
  });
  if (inside.length > 0) blocks.t1 = { name: 'phrase-maker.phrase-maker', inside: { do: 'b1' } };
  return makeProject(blocks);
}
