import type { Project } from '@rbs/plugin-api';

const MOST_STARTERS = 4;

/** The names of the Helper's quick starts for this project, whose words are under `starters.helper`:
 * ideas for one with nothing in it yet, else a hint first, since a hint leads to the fix. */
export function starterNames(project: Project, hasFailure: boolean): string[] {
  const names = Object.values(project.blocks).map((block) => block.name);
  if (names.every((name) => name === 'logic.start')) return ['firstTune', 'firstDrawing', 'ideas'];
  const uses = (plugin: string) => names.some((name) => name.startsWith(`${plugin}.`));
  const starters = ['hint'];
  if (hasFailure) starters.push('fix');
  starters.push('explain');
  if (uses('music') && !uses('drums')) starters.push('beat');
  if (uses('turtle')) starters.push('drawing');
  starters.push('next');
  return starters.slice(0, MOST_STARTERS);
}
