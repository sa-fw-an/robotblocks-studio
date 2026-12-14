import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';
import { runLoop, sendPassStarted } from '../pass-started';
import { BREAK } from '../signals';

// A decimal counts its whole passes only, so 2.5 runs 2 times and anything below 1 runs none.
function* runPasses(ctx: BlockCtx, times: number): MayPause<Signal | undefined> {
  for (let pass = 1; pass <= times; pass++) {
    sendPassStarted(ctx, pass);
    const signal = yield* ctx.runMouth('do');
    if (signal === BREAK) return;
    if (signal !== undefined) return signal;
  }
}

export default defineBlock({
  name: 'repeat',
  palette: 'flow',
  shape: 'holder',
  // Prints hello three times.
  example: {
    name: 'logic.repeat',
    slots: { times: 3 },
    inside: { do: [{ name: 'logic.print', slots: { value: 'hello' } }] },
  },
  slots: {
    times: {
      type: 'number',
      default: 4,
      quickPicks: [2, 4, 8, 16],
    },
  },
  mouths: ['do'],
  *run(ctx, { times }) {
    return yield* runLoop(ctx, runPasses(ctx, times));
  },
});
