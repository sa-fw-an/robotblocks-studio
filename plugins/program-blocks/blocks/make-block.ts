import { defineBlock, makeCountedIdMaker } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, EditStep, Project } from '@rbs/plugin-api';
import { blocksFor } from '../templates';
import type { MadeBlocks } from '../templates';

// A made block starts a new stack to the right of the stack that made it, one row lower each time.
const NEW_STACK_GAP = 400;
const STACK_ROW = 60;
// The thread waits a moment after making a block, so you see it appear.
const WAIT_AFTER_MAKING = 1;
// Counting, not random, so the same program makes the same ids every run.
const TOP_ID_START = 'made';
const INSIDE_ID_START = 'madeinside';

// One edit step adds the blocks and their new stack, so one undo takes them all away.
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
    const inside = makeCountedIdMaker(project, INSIDE_ID_START)();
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
  // Gives back the new block's id, so other program blocks can find it.
  *run(ctx, { name, inputs }) {
    const made = blocksFor(name, inputs) ?? ctx.fail('unknownBlock', { name });
    const project = ctx.program.read();
    const top = makeCountedIdMaker(project, TOP_ID_START)();
    ctx.program.apply(stepFor(ctx, project, made, top));
    yield* ctx.wait(WAIT_AFTER_MAKING);
    return top;
  },
});
