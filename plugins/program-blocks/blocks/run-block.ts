import { defineBlock } from '@rbs/plugin-api';
import { BLOCK_SLOTS, readBlock } from '../project-blocks';

export default defineBlock({
  name: 'run-block',
  palette: 'program',
  shape: 'command',
  slots: BLOCK_SLOTS,
  // Like v3: a start block starts its stack as a new thread; any other block runs, with the
  // blocks below it, inside this thread. A stop or return in there ends only that run.
  *run(ctx, { block }) {
    const found = readBlock(ctx, ctx.program.read(), block);
    if (found.name === 'logic.start') {
      ctx.startThread(block);
      return;
    }
    yield* ctx.runStack(block);
  },
});
