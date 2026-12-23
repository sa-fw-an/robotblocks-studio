import { defineBlock } from '@rbs/plugin-api';
import type { Change } from '@rbs/plugin-api';
import { BLOCK_SLOTS, listBlocksFrom, readBlock, takeOutChanges } from '../project-blocks';

export default defineBlock({
  name: 'delete-block',
  palette: 'program',
  shape: 'command',
  slots: BLOCK_SLOTS,
  // A block that is running can't be deleted: the engine refuses it.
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
      changes: [...takeOutChanges(project, block), ...removed],
      focus: [],
    });
  },
});
