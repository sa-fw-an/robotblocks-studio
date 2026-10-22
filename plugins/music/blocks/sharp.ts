import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'sharp',
  palette: 'pitch',
  shape: 'holder',
  mouths: ['do'],
  *run(ctx) {
    return yield* runMouthWith(ctx, 'accidental', ctx.memory(musicMemory).accidental + 1);
  },
});
