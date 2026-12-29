import type { Project } from '@rbs/plugin-api';

/** The eleven areas a project is scored on, in the order the radar chart goes round. */
const RUBRIC_AREAS = [
  'rhythm',
  'pitch',
  'tone',
  'mouse',
  'pen',
  'number',
  'flow',
  'action',
  'sensors',
  'media',
  'mice',
] as const;

/** One of the rubric's areas, like `rhythm`. */
type RubricArea = (typeof RUBRIC_AREAS)[number];

/** One area's score: how many different kinds of block from it the project uses. */
export type RubricScore = { area: RubricArea; kinds: number };

/** Scores the project on each area by the number of different blocks it uses from that area's palettes. A block of no area, or of one not listed here, isn't counted. */
export function scoreRubric(
  project: Project,
  areaOf: (blockName: string) => string | undefined,
): RubricScore[] {
  const names = [...new Set(Object.values(project.blocks).map(({ name }) => name))];
  return RUBRIC_AREAS.map((area) => ({
    area,
    kinds: names.filter((name) => areaOf(name) === area).length,
  }));
}
