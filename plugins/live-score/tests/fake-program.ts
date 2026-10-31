import type { EditStep, ProgramApi, Project, ProjectBlock } from '@rbs/plugin-api';

/** A program holding a project with only these blocks, which records the edit steps it is given. */
export function fakeProgram(blocks: Record<string, ProjectBlock>) {
  const applied: EditStep[] = [];
  const project: Project = {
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
    stacks: [],
    blocks,
  };
  const program: ProgramApi = {
    read: () => project,
    apply: (step) => applied.push(step),
    findSlotValues: () => [],
  };
  return { program, applied, project };
}
