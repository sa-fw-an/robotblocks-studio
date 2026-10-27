import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, EditStep, Project } from '@rbs/plugin-api';
import { blocksFor } from '../templates';
import type { MadeBlocks } from '../templates';

// A made block starts a new stack to the right of the stack that made it, one row lower each time.
const NEW_STACK_GAP = 400;
const STACK_ROW = 60;
// Like v3, the thread waits a moment after making a block, so you see it appear.
const WAIT_AFTER_MAKING = 1;
const TOP_PREFIX = 'made';
const INSIDE_PREFIX = 'madeinside';

// Counting, not random, so the same program makes the same ids every run.
function freshBlockId(project: Project, prefix: string): BlockId {
  let count = 1;
  while (Object.hasOwn(project.blocks, `${prefix}${String(count)}`)) count++;
  return `${prefix}${String(count)}`;
}

// One edit step adds the blocks and their new stack, so one undo takes them all away (05 §4.1).
function stepFor(ctx: BlockCtx, project: Project, made: MadeBlocks, top: BlockId): EditStep {
  const own = project.stacks.find((stack) => stack.top === ctx.thread.stack);
  const at = { x: (own?.x ?? 0) + NEW_STACK_GAP, y: STACK_ROW * project.stacks.length };
  const step: EditStep = {
    label: 'program-blocks.make-block.label',
    source: 'run',
    changes: [],
    focus: [top],
  };
  if (made.inside === undefined) {
    step.changes.push({ kind: 'addBlock', id: top, block: made.top });
  } else {
    const inside = freshBlockId(project, INSIDE_PREFIX);
    step.changes.push({ kind: 'addBlock', id: inside, block: made.inside });
    step.changes.push({
      kind: 'addBlock',
      id: top,
      block: { ...made.top, inside: { do: inside } },
    });
  }
  step.changes.push({ kind: 'addStack', index: project.stacks.length, stack: { top, ...at } });
  return step;
}

export default defineBlock({
  name: 'make-block',
  palette: 'program',
  shape: 'value',
  gives: 'text',
  slots: {
    name: { type: 'text', default: 'note' },
    inputs: { type: 'anything', default: 0, many: { min: 0, max: 4, count: 0 } },
  },
  // Gives back the new block's id, so other program blocks can find it (04 §11.5).
  *run(ctx, { name, inputs }) {
    const made = blocksFor(name, inputs) ?? ctx.fail('unknownBlock', { name });
    const project = ctx.program.read();
    const top = freshBlockId(project, TOP_PREFIX);
    ctx.program.apply(stepFor(ctx, project, made, top));
    yield* ctx.wait(WAIT_AFTER_MAKING);
    return top;
  },
});
