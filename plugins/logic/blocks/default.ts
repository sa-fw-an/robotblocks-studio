import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import memory from '../memory';

// Yes when a case sits below this block in the same switch.
function hasCaseBelow(ctx: BlockCtx): boolean {
  const blocks = ctx.program.read().blocks;
  let below = blocks[ctx.block]?.next;
  while (below !== undefined) {
    if (blocks[below]?.name === 'logic.case') return true;
    below = blocks[below]?.next;
  }
  return false;
}

// It runs only if no case in the switch matched, wherever it sits.
export default defineBlock({
  name: 'default',
  palette: 'flow',
  shape: 'holder',
  belongsInside: ['logic.switch'],
  mouths: ['do'],
  *run(ctx) {
    const running = ctx.memory(memory).switches.at(-1);
    if (running === undefined) return ctx.fail('notInSwitch');
    if (running.isMatched) return;
    if (!running.isDefaultTurn && hasCaseBelow(ctx)) {
      running.isDefaultWaiting = true;
      return;
    }
    running.isMatched = true;
    return yield* ctx.runMouth('do');
  },
});
