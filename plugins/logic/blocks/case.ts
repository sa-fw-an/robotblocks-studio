import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';
import { isSameValue } from '../values';

export default defineBlock({
  name: 'case',
  palette: 'flow',
  shape: 'holder',
  belongsInside: ['logic.switch'],
  slots: { value: { type: 'anything', default: 1 } },
  mouths: ['do'],
  *run(ctx, { value }) {
    const running = ctx.memory(memory).switches.at(-1);
    if (running === undefined) return ctx.fail('notInSwitch');
    if (running.isMatched || running.isDefaultTurn) return;
    if (!isSameValue(running.value, value)) return;
    running.isMatched = true;
    return yield* ctx.runMouth('do');
  },
});
