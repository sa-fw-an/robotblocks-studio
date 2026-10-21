import type { Project } from '@rbs/plugin-api';
import { SAVE_FORMAT } from './empty-project';
import { findFreeSpace } from './free-space';
import type { OpenProblem } from './open-report';
import { hasProjectShape, isFields } from './project-shape';

export type ProjectFileProblem = 'notAProject' | 'damaged' | 'newerFormat';

// A file we can't open at all. The App shows words for `problem` from its text files (05 §12).
export class ProjectFileError extends Error {
  readonly problem: ProjectFileProblem;

  constructor(problem: ProjectFileProblem) {
    super(`The project file can't be opened: ${problem}`);
    this.problem = problem;
  }
}

// Only JSON.parse reads the file: nothing in it is ever run (05 §7.4).
function parseJson(fileText: string): unknown {
  try {
    return JSON.parse(fileText);
  } catch {
    throw new ProjectFileError('damaged');
  }
}

function checkFormat(format: unknown): void {
  if (typeof format !== 'number' || !Number.isInteger(format) || format < 1) {
    throw new ProjectFileError('damaged');
  }
  // We can't guess what a newer format changed, so we refuse it and leave the file alone (05 §8.3).
  if (format > SAVE_FORMAT) throw new ProjectFileError('newerFormat');
}

function placeStacksWithoutPosition(savedStacks: unknown): OpenProblem[] {
  if (!Array.isArray(savedStacks)) return [];
  const stacks: unknown[] = savedStacks;
  const problems: OpenProblem[] = [];
  for (const stack of stacks) {
    if (!isFields(stack) || typeof stack.top !== 'string') continue;
    if (typeof stack.x === 'number' && typeof stack.y === 'number') continue;
    const placedYs = stacks.flatMap((other) =>
      isFields(other) && typeof other.y === 'number' ? [other.y] : [],
    );
    Object.assign(stack, findFreeSpace(placedYs));
    problems.push({ kind: 'stackWithoutPosition', block: stack.top });
  }
  return problems;
}

// The edge where a project file comes in: checks its shape before anything trusts it (13 §3.3).
export function readProjectFile(fileText: string): { project: Project; problems: OpenProblem[] } {
  const data = parseJson(fileText);
  if (!isFields(data) || data.format === undefined) throw new ProjectFileError('notAProject');
  checkFormat(data.format);
  const problems = placeStacksWithoutPosition(data.stacks);
  if (!hasProjectShape(data)) throw new ProjectFileError('damaged');
  // Checked: hasProjectShape just looked at every field Project has.
  return { project: data as Project, problems };
}
