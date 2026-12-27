import { nameKey } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { listActions } from './song-blocks';

// Colour names of the blocks, so each theme gives its own colours, all readable under a block's words.
const PART_COLORS = [
  'turtle-graphics',
  'music-pitch',
  'logic-number',
  'logic-action',
  'drums-drum',
  'logic-boolean',
  'music-rhythm',
];

/** A colour for each action by its name key: the same wherever it plays, and after a move or a new name. */
export function colorParts(project: Project): ReadonlyMap<string, string> {
  return new Map(
    listActions(project).map(({ name }, index) => [
      nameKey(name),
      PART_COLORS[index % PART_COLORS.length] ?? 'logic-action',
    ]),
  );
}
