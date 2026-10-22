import { defineBlock } from '@rbs/plugin-api';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'crescendo',
  palette: 'volume',
  shape: 'holder',
  slots: { change: { type: 'number', default: 5, quickPicks: [-10, -5, 1, 2, 5, 10, 20] } },
  mouths: ['do'],
  // Each note inside is this much louder than the one before; a negative change gets softer (11 §5.5).
  *run(ctx, { change }) {
    return yield* runMouthWith(ctx, 'crescendo', change);
  },
});
