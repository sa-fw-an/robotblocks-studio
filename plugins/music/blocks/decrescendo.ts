import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithCrescendo } from '../run-mouth-with';

export default defineBlock({
  name: 'decrescendo',
  palette: 'volume',
  shape: 'holder',
  slots: { change: { type: 'number', default: 5, quickPicks: [1, 2, 3, 4, 5, 10, 15, 20] } },
  mouths: ['do'],
  // v3's decrescendo: each note inside is this much softer than the one before; afterwards the volume goes back.
  *run(ctx, { change }) {
    return yield* runMouthWithCrescendo(ctx, -change);
  },
});
