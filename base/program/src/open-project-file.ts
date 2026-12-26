import type { Project } from '@rbs/plugin-api';
import { checkBlockCount, countBlocks } from './block-limit';
import { findPlaceholderProblems } from './open-report';
import type { OpenProblem } from './open-report';
import type { ProgramSetup } from './program-setup';
import { checkProjectRules } from './project-rules';
import { readProjectFile } from './read-project-file';
import { repairDeepBlocks } from './repair-deep-blocks';
import { repairLinks } from './repair-links';
import { repairLooseBlocks } from './repair-loose-blocks';
import { repairSlots } from './repair-slots';
import { runUpgrades } from './run-upgrades';

// Every project goes through the same path: read, upgrade, then repair what we safely can.
export function openProjectFile(
  fileText: string,
  setup: ProgramSetup,
  { canRepairPlaceholders } = { canRepairPlaceholders: true },
): { project: Project; problems: OpenProblem[] } {
  const read = readProjectFile(fileText);
  checkBlockCount(countBlocks(read.project));
  const upgraded = runUpgrades(read.project, setup.plugins);
  const project = upgraded.project;
  if (canRepairPlaceholders) {
    for (const plugin of setup.plugins) plugin.repairPlaceholders?.(project);
  }
  // Slots first: resetting a bad slot can leave a plugged block loose, which the link repairs then fix.
  const slotProblems = repairSlots(project, setup);
  const linkProblems = repairLinks(project, setup);
  const looseBlockProblems = repairLooseBlocks(project);
  const deepBlockProblems = repairDeepBlocks(project);
  checkProjectRules(project, setup);
  return {
    project,
    problems: [
      ...read.problems,
      ...upgraded.problems,
      ...slotProblems,
      ...linkProblems,
      ...looseBlockProblems,
      ...deepBlockProblems,
      ...findPlaceholderProblems(project, setup),
    ],
  };
}
