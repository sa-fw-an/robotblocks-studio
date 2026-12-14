import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from '../tools/services';

/** One column the user picked: the status field it shows, and the variable's name when it shows a variable. */
export type StatusColumn = { field: string; variableName?: string };

// A value block shows the status field of its own full name, like `turtle.x`; these blocks read a field named otherwise.
const FIELD_OF_BLOCK: Record<string, string> = {
  'music.current-pitch': 'music.lastPitch',
  'music.whole-notes-played': 'music.wholeNotesPlayed',
  'music.current-meter': 'music.meter',
  'music.beat-count': 'music.beat',
  'music.bar-count': 'music.bar',
};

// Logic keeps each variable by its name key: trimmed, each run of spaces as one, then lowercase.
function columnOf(project: Project, valueBlock: BlockId): StatusColumn | undefined {
  const block = project.blocks[valueBlock];
  if (block === undefined) return undefined;
  const name = block.slots?.name;
  if (block.name === 'logic.get' && typeof name === 'string') {
    const nameKey = name.trim().replace(/\s+/g, ' ').toLowerCase();
    return { field: `logic.${nameKey}`, variableName: name };
  }
  return { field: FIELD_OF_BLOCK[block.name] ?? block.name };
}

/** The columns the blocks inside the status block pick: each `print` there shows the value block plugged into it. */
export function pickColumns(project: Project, setup: readonly FoundBlock[]): StatusColumn[] {
  const columns: StatusColumn[] = [];
  for (const { block } of setup) {
    // A plugged block is saved as `{ block: id }` in the slot.
    const plugged = block.slots?.value;
    if (block.name !== 'logic.print' || !isPlainObject(plugged) || !('block' in plugged)) continue;
    if (typeof plugged.block !== 'string') continue;
    const column = columnOf(project, plugged.block);
    if (column !== undefined) columns.push(column);
  }
  return columns;
}
