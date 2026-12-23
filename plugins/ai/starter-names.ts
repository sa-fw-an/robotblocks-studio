import type { Project } from '@rbs/plugin-api';

const MOST_STARTERS = 4;

// A project with nothing in it yet has only its start blocks.
function blockNames(project: Project): string[] {
  const names = Object.values(project.blocks).map((block) => block.name);
  return names.every((name) => name === 'logic.start') ? [] : names;
}

/** The names of the Builder's quick starts, whose words are under `starters.builder`: things to make
 * in an empty project, else things to do with what is there. */
export function builderStarterNames(project: Project): string[] {
  if (blockNames(project).length === 0) return ['songAndPicture', 'dance', 'house'];
  return ['addDrums', 'faster', 'clear', 'openScore'];
}

/** The names of the Helper's quick starts for this project, whose words are under `starters.helper`:
 * ideas for one with nothing in it yet, else a hint first, since a hint leads to the fix. */
export function starterNames(project: Project, hasFailure: boolean): string[] {
  const names = blockNames(project);
  if (names.length === 0) return ['firstTune', 'firstDrawing', 'ideas'];
  const uses = (plugin: string) => names.some((name) => name.startsWith(`${plugin}.`));
  const starters = ['hint'];
  if (hasFailure) starters.push('fix');
  starters.push('explain');
  if (uses('music') && !uses('drums')) starters.push('beat');
  if (uses('turtle')) starters.push('drawing');
  starters.push('next');
  return starters.slice(0, MOST_STARTERS);
}
