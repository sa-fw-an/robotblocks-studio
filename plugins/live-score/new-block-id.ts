import type { BlockId, Project } from '@rbs/plugin-api';

// A new block's id only needs to be new in this project (05 §3.1).
const ID_START = 'score';

/** An id no block of the project has, and none of the ids already `taken` for this edit. */
export function newBlockId(project: Project, taken: readonly BlockId[]): BlockId {
  let number = 1;
  while (
    project.blocks[`${ID_START}${number}`] !== undefined ||
    taken.includes(`${ID_START}${number}`)
  ) {
    number += 1;
  }
  return `${ID_START}${number}`;
}
