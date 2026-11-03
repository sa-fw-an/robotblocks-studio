import type { Project } from '@rbs/plugin-api';
import { SAVE_FORMAT } from './empty-project';
import type { OpenProblem } from './open-report';
import { hasProjectShape, isFields } from './project-shape';
import type { Fields } from './project-shape';
import { repairFields } from './repair-fields';

export type ProjectFileProblem =
  | 'notAProject'
  | 'damaged'
  | 'newerFormat'
  | 'badPath'
  | 'tooManyFiles'
  | 'projectTooBig'
  | 'assetTooBig'
  | 'assetsTooBig'
  | 'backupTooBig'
  | 'tooManyBlocks';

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

// A file with neither blocks nor stacks has nothing we can repair from (D15).
function checkHasProgram(data: Fields): void {
  if (!isFields(data.blocks) && !Array.isArray(data.stacks)) throw new ProjectFileError('damaged');
}

// The edge where a project file comes in: checks its shape before anything trusts it (13 §3.3).
export function readProjectFile(fileText: string): { project: Project; problems: OpenProblem[] } {
  const data = parseJson(fileText);
  if (!isFields(data) || data.format === undefined) throw new ProjectFileError('notAProject');
  checkFormat(data.format);
  checkHasProgram(data);
  const problems = repairFields(data);
  if (!hasProjectShape(data)) throw new Error('The repaired project file still has a bad field');
  // Checked: hasProjectShape just looked at every field Project has.
  return { project: data as Project, problems };
}
