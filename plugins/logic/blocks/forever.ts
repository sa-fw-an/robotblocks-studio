import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';
import { runPacedPass } from '../paced-pass';
import { runLoop } from '../pass-started';
import { BREAK } from '../signals';

function* runPasses(ctx: BlockCtx): MayPause<Signal | undefined> {
  for (let pass = 1; ; pass++) {
    const signal = yield* runPacedPass(ctx, pass);
    if (signal === BREAK) return;
    if (signal !== undefined) return signal;
  }
}

export default defineBlock({
  name: 'forever',
  palette: 'flow',
  shape: 'end',
  // Prints tick once a second until Stop.
  example: {
    name: 'logic.forever',
    inside: { do: [{ name: 'logic.print', slots: { value: 'tick' } }, { name: 'logic.wait' }] },
  },
  mouths: ['do'],
  *run(ctx) {
    return yield* runLoop(ctx, runPasses(ctx));
  },
});
