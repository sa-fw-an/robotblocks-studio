import { defineBlock } from '@rbs/plugin-api';
import type { BlockId, Change, Position, Project } from '@rbs/plugin-api';
import { BLOCK_SLOTS, readBlock, takeOutChanges } from '../project-blocks';

function moveChanges(project: Project, block: BlockId, after: Position): Change[] {
  const stack = project.stacks.find((candidate) => candidate.top === block);
  if (stack !== undefined) {
    return [{ kind: 'moveStack', top: block, before: { x: stack.x, y: stack.y }, after }];
  }
  return [
    ...takeOutChanges(project, block),
    { kind: 'addStack', index: project.stacks.length, stack: { top: block, ...after } },
  ];
}

export default defineBlock({
  name: 'move-block',
  palette: 'program',
  shape: 'command',
  // Moves a block, with the blocks below it, to x and y in the workspace, as its own stack.
  slots: {
    ...BLOCK_SLOTS,
    x: { type: 'number', default: 0 },
    y: { type: 'number', default: 0 },
  },
  run(ctx, { block, x, y }) {
    const project = ctx.program.read();
    readBlock(ctx, project, block);
    ctx.program.apply({
      label: 'program-blocks.move-block.label',
      source: 'run',
      changes: moveChanges(project, block, { x, y }),
      focus: [block],
    });
  },
});
