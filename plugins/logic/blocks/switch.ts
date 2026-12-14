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
    const running = { value, isMatched: false, isDefaultWaiting: false, isDefaultTurn: false };
    switches.push(running);
    let signal = yield* ctx.runMouth('do');
    // No case matched, so a default that waited for the cases after it runs now.
    if (signal === undefined && !running.isMatched && running.isDefaultWaiting) {
      running.isDefaultTurn = true;
      signal = yield* ctx.runMouth('do');
    }
    switches.pop();
    return signal;
  },
});
