import { nameKey, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { FoundBlock } from '../tools/services';

/** One column the user picked: the status field it shows, and the variable's name when it shows a variable. */
export type StatusColumn = { field: string; variableName?: string };

// A value block shows the status field of its own full name, like `turtle.x`. A variable is the exception:
// logic keeps each by its name key.
function columnOf(project: Project, valueBlock: BlockId): StatusColumn | undefined {
  const block = project.blocks[valueBlock];
  if (block === undefined) return undefined;
  const name = block.slots?.name;
  if (block.name === 'logic.get' && typeof name === 'string') {
    return { field: `logic.${nameKey(name)}`, variableName: name };
  }
  return { field: block.name };
}

/** The columns the blocks inside the status block pick: each `print` there shows the value block plugged into it. */
export function pickColumns(project: Project, setup: readonly FoundBlock[]): StatusColumn[] {
  const columns: StatusColumn[] = [];
  for (const { block } of setup) {
    const plugged = pluggedBlockId(block.slots?.value);
    if (block.name !== 'logic.print' || plugged === undefined) continue;
    const column = columnOf(project, plugged);
    if (column !== undefined) columns.push(column);
  }
  return columns;
}
