import { defineBlock } from '@rbs/plugin-api';
import { runPacedPass } from '../paced-pass';
import { BREAK } from '../signals';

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
    for (let pass = 1; ; pass++) {
      const signal = yield* runPacedPass(ctx, pass);
      if (signal === BREAK) return;
      if (signal !== undefined) return signal;
    }
  },
});
