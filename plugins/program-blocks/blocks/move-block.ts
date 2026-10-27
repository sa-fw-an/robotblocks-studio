import { defineBlock } from '@rbs/plugin-api';
import { BLOCK_SLOTS, readBlock } from '../project-blocks';

export default defineBlock({
  name: 'move-block',
  palette: 'program',
  shape: 'command',
  // Moves a loose stack to x and y in the workspace.
  slots: {
    ...BLOCK_SLOTS,
    x: { type: 'number', default: 0 },
    y: { type: 'number', default: 0 },
  },
  run(ctx, { block, x, y }) {
    const project = ctx.program.read();
    readBlock(ctx, project, block);
    const stack = project.stacks.find((candidate) => candidate.top === block);
    if (stack === undefined) return ctx.fail('notLoose', { block });
    ctx.program.apply({
      label: 'program-blocks.move-block.label',
      source: 'run',
      changes: [
        { kind: 'moveStack', top: block, before: { x: stack.x, y: stack.y }, after: { x, y } },
      ],
      focus: [block],
    });
  },
});
