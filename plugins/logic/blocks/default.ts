import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';

// It runs only if no case above it matched, so it goes last in the switch.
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
    running.isMatched = true;
    return yield* ctx.runMouth('do');
  },
});
