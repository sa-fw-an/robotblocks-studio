import type { BlockId, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import { findPlaces } from './project-places';
import type { Places } from './project-places';

/** How many blocks a collapsed block hides: every block in its mouths. An expanded block hides none (08 §4.4). */
export function countHiddenBlocks(project: Project, id: BlockId): number {
  const block = project.blocks[id];
  if (block?.collapsed !== true) return 0;
  const hidden = new Set<BlockId>();
  for (const first of Object.values(block.inside ?? {})) markStack(project, first, hidden);
  return hidden.size;
}

/** Every collapsed block that hides this one, outermost first. Empty when the block shows (08 §12). */
function listHidingBlocks(project: Project, places: Places, id: BlockId): BlockId[] {
  const hiding: BlockId[] = [];
  for (let place = places.get(id); place !== undefined;) {
    if (place.kind !== 'next' && place.kind !== 'mouth' && place.kind !== 'slot') break;
    // Only a mouth hides: the block below a collapsed block, and its slots, still show.
    if (place.kind === 'mouth' && project.blocks[place.block]?.collapsed === true) {
      hiding.unshift(place.block);
    }
    place = places.get(place.block);
  }
  return hiding;
}

/** A failed block that collapsed blocks hide, and those blocks, outermost first (08 §12). */
export type HiddenProblem = { block: BlockId; hiding: BlockId[] };

/** The failed blocks that can't be seen because a collapsed block hides them, in the order they failed. */
export function listHiddenProblems(project: Project, failed: readonly BlockId[]): HiddenProblem[] {
  const places = findPlaces(project);
  return failed
    .map((block) => ({ block, hiding: listHidingBlocks(project, places, block) }))
    .filter((problem) => problem.hiding.length > 0);
}
