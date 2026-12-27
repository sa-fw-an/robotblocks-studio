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

// Which area each palette's blocks count for, by the palette's full name.
const AREA_OF_PALETTE: Readonly<Record<string, RubricArea>> = {
  'music.rhythm': 'rhythm',
  'music.meter': 'rhythm',
  'music.pitch': 'pitch',
  'music.intervals': 'pitch',
  'music.tone': 'tone',
  'music.ornament': 'tone',
  'music.volume': 'tone',
  'drums.drum': 'tone',
  'turtle.graphics': 'mouse',
  'turtle.pen': 'pen',
  'dance.dance': 'mouse',
  'logic.number': 'number',
  'logic.boolean': 'number',
  'logic.extras': 'number',
  'data.heap': 'number',
  'data.dictionary': 'number',
  'program-blocks.program': 'number',
  'logic.flow': 'flow',
  'logic.action': 'action',
  'logic.boxes': 'action',
  'sensors.sensors': 'sensors',
  'mic.mic': 'sensors',
  'media.media': 'media',
  'camera.camera': 'media',
  'stage.stage': 'media',
  'ensemble.ensemble': 'mice',
};

/** One area's score: how many different kinds of block from it the project uses. */
export type RubricScore = { area: RubricArea; kinds: number };

/** Scores the project on each area by the number of different blocks it uses from that area's palettes. */
export function scoreRubric(
  project: Project,
  paletteOf: (blockName: string) => string | undefined,
): RubricScore[] {
  const kindsByArea = new Map<RubricArea, Set<string>>();
  for (const { name } of Object.values(project.blocks)) {
    const palette = paletteOf(name);
    const area = palette === undefined ? undefined : AREA_OF_PALETTE[palette];
    if (area === undefined) continue;
    const kinds = kindsByArea.get(area) ?? new Set();
    kinds.add(name);
    kindsByArea.set(area, kinds);
  }
  return RUBRIC_AREAS.map((area) => ({ area, kinds: kindsByArea.get(area)?.size ?? 0 }));
}
