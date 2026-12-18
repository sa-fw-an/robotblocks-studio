import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { Starter } from '../starters/starter';

/** A project with these blocks, and a stack for each top, in order. */
export function makeProject(blocks: Record<BlockId, ProjectBlock>, tops: BlockId[]): Project {
  return {
    format: 1,
    id: 'test',
    title: 'Test',
    created: '2026-12-01T10:00:00Z',
    modified: '2026-12-01T10:00:00Z',
    app: 'test',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: 100, y: 60 * index })),
    blocks,
  };
}

/** A project holding a fresh copy of a lesson's starter blocks, safe to change in a test. */
export function fromStarter(starter: Starter): Project {
  const copy = structuredClone(starter);
  return { ...makeProject(copy.blocks, []), stacks: copy.stacks };
}

/** Takes these blocks off the workspace as stacks of their own, as when they are snapped under another block. */
export function snapIn(project: Project, ids: BlockId[]): void {
  project.stacks = project.stacks.filter((stack) => !ids.includes(stack.top));
}

/** Adds a block that sits on the workspace as its own stack. */
export function addStack(project: Project, id: BlockId, block: ProjectBlock): void {
  project.blocks[id] = block;
  project.stacks.push({ top: id, x: 0, y: 0 });
}
