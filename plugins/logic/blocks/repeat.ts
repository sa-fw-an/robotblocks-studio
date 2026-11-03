import { defineBlock } from '@rbs/plugin-api';
import { sendPassStarted } from '../pass-started';
import { BREAK } from '../signals';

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
      rules: { min: 0, whole: true },
      quickPicks: [2, 4, 8, 16],
    },
  },
  mouths: ['do'],
  *run(ctx, { times }) {
    for (let pass = 1; pass <= times; pass++) {
      sendPassStarted(ctx, pass);
      const signal = yield* ctx.runMouth('do');
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
