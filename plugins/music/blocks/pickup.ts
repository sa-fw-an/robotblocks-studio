import { defineBlock, nearestFraction } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'pickup',
  palette: 'meter',
  shape: 'command',
  slots: {
    length: {
      type: 'fraction',
      default: 0,
      rules: { min: 0 },
      quickPicks: [0, '1/8', '1/4', '1/2'],
    },
  },
  // Notes in the first `length` whole notes come before bar 1, so beats and bars count from its end (07 §7).
  run(ctx, { length }) {
    ctx.memory(musicMemory).pickup = nearestFraction(length);
  },
});
