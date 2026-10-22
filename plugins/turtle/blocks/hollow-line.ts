import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'hollow-line',
  palette: 'pen',
  shape: 'holder',
  mouths: ['do'],
  *run(ctx) {
    const modes = ctx.memory(memory);
    const wasHollow = modes.isHollow;
    modes.isHollow = true;
    const signal = yield* ctx.runMouth('do');
    modes.isHollow = wasHollow;
    return signal;
  },
});
