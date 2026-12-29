import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';
import { ownStack, NEW_THREAD_NAME_SLOTS } from '../members';

export default defineBlock({
  name: 'set-name',
  palette: 'ensemble',
  shape: 'command',
  slots: NEW_THREAD_NAME_SLOTS,
  // Only for this run: the start block keeps its own name, so Play gives the old name back.
  // The message lets the ensemble service name the turtle outside a block too, for sensors.
  run(ctx, { name }) {
    const stack = ownStack(ctx);
    ctx.sharedMemory(memory).names[stack] = name;
    ctx.send('ensemble.renamed', { stack, name });
  },
});
