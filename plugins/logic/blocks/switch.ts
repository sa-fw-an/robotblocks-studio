import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

export default defineBlock({
  name: 'switch',
  palette: 'flow',
  shape: 'holder',
  slots: { value: { type: 'anything', default: 1 } },
  mouths: ['do'],
  *run(ctx, { value }) {
    const switches = ctx.memory(memory).switches;
    switches.push({ value, isMatched: false });
    const signal = yield* ctx.runMouth('do');
    switches.pop();
    return signal;
  },
});
