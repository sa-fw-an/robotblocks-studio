import type { EditStep, ProgramApi, Project, ProjectBlock } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';

/** A program holding a project with only these blocks, which records the edit steps it is given. */
export function fakeProgram(blocks: Record<string, ProjectBlock>) {
  const applied: EditStep[] = [];
  const project: Project = { ...EMPTY_PROJECT, blocks };
  const program: ProgramApi = {
    read: () => project,
    apply: (step) => applied.push(step),
    findSlotValues: () => [],
  };
  return { program, applied, project };
}
