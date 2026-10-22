import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithCrescendo } from '../run-mouth-with';

export default defineBlock({
  name: 'crescendo',
  palette: 'volume',
  shape: 'holder',
  slots: { change: { type: 'number', default: 5, quickPicks: [-10, -5, 1, 2, 5, 10, 20] } },
  mouths: ['do'],
  // Each note inside is this much louder than the one before (softer below 0); afterwards the volume goes back, as in v3.
  *run(ctx, { change }) {
    return yield* runMouthWithCrescendo(ctx, change);
  },
});
