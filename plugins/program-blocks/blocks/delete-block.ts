import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx, Change, Project } from '@rbs/plugin-api';
import {
  BLOCK_SLOTS,
  findParentLink,
  listBlocksFrom,
  readBlock,
  stackIndexOf,
} from '../project-blocks';

// First the block lets go of where it hangs, then it and everything below it go (v3's delete block).
function unhookChange(ctx: BlockCtx, project: Project, block: string): Change {
  const index = stackIndexOf(project, block);
  const stack = project.stacks[index];
  if (stack !== undefined) return { kind: 'removeStack', index, stack };
  const link = findParentLink(project, block);
  if (link === undefined) return ctx.fail('pluggedBlock', { block });
  return { kind: 'setLink', parent: link.parent, place: link.place, before: block };
}

export default defineBlock({
  name: 'delete-block',
  palette: 'program',
  shape: 'command',
  slots: BLOCK_SLOTS,
  // A block that is running can't be deleted: the engine refuses it (06 §15).
  run(ctx, { block }) {
    const project = ctx.program.read();
    readBlock(ctx, project, block);
    const removed: Change[] = listBlocksFrom(project, block).map((id) => ({
      kind: 'removeBlock',
      id,
      block: readBlock(ctx, project, id),
    }));
    ctx.program.apply({
      label: 'program-blocks.delete-block.label',
      source: 'run',
      changes: [unhookChange(ctx, project, block), ...removed],
      focus: [],
    });
  },
});
