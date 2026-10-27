import type { BlockCtx, BlockId, Project } from '@rbs/plugin-api';

// A new start stack sits to the right of every other stack, so it never covers one.
const NEW_STACK_GAP = 300;
const NEW_STACK_Y = 20;
const ID_PREFIX = 'thread';

// Counting, not random, so the same program makes the same ids every run.
function freshBlockId(project: Project): BlockId {
  let count = 1;
  while (Object.hasOwn(project.blocks, `${ID_PREFIX}${String(count)}`)) count++;
  return `${ID_PREFIX}${String(count)}`;
}

/** Adds an empty start stack with this name, with one edit step, and gives back its top block id (v3's new turtle). */
export function addStartStack(ctx: BlockCtx, name: string): BlockId {
  const project = ctx.program.read();
  const id = freshBlockId(project);
  const rightmost = Math.max(0, ...project.stacks.map((stack) => stack.x));
  ctx.program.apply({
    label: 'ensemble.new-thread.label',
    source: 'run',
    changes: [
      { kind: 'addBlock', id, block: { name: 'logic.start', slots: { name } } },
      {
        kind: 'addStack',
        index: project.stacks.length,
        stack: { top: id, x: rightmost + NEW_STACK_GAP, y: NEW_STACK_Y },
      },
    ],
    focus: [id],
  });
  return id;
}
