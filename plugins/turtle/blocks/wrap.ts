import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'wrap',
  palette: 'graphics',
  shape: 'holder',
  slots: { mode: { type: 'dropdown', default: 'on', options: ['on', 'off'] } },
  mouths: ['do'],
  *run(ctx, { mode }) {
    const modes = ctx.memory(memory);
    const wasWrapping = modes.isWrapping;
    modes.isWrapping = mode === 'on';
    const signal = yield* ctx.runMouth('do');
    modes.isWrapping = wasWrapping;
    return signal;
  },
});
