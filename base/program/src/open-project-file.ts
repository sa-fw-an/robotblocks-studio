import type { Project } from '@rbs/plugin-api';
import { findPlaceholderProblems } from './open-report';
import type { OpenProblem } from './open-report';
import type { ProgramSetup } from './program-setup';
import { checkProjectRules } from './project-rules';
import { readProjectFile } from './read-project-file';
import { repairLinks } from './repair-links';
import { repairLooseBlocks } from './repair-loose-blocks';
import { repairSlots } from './repair-slots';
import { runUpgrades } from './run-upgrades';

// Every project goes through the same path: read, upgrade, then repair what we safely can (05 §6, §8).
export function openProjectFile(
  fileText: string,
  setup: ProgramSetup,
): { project: Project; problems: OpenProblem[] } {
  const read = readProjectFile(fileText);
  const upgraded = runUpgrades(read.project, setup.plugins);
  const project = upgraded.project;
  // Slots first: resetting a bad slot can leave a plugged block loose, which the link repairs then fix.
  const slotProblems = repairSlots(project, setup);
  const linkProblems = repairLinks(project, setup);
  const looseBlockProblems = repairLooseBlocks(project, setup);
  checkProjectRules(project, setup);
  return {
    project,
    problems: [
      ...read.problems,
      ...upgraded.problems,
      ...slotProblems,
      ...linkProblems,
      ...looseBlockProblems,
      ...findPlaceholderProblems(project, setup),
    ],
  };
}
