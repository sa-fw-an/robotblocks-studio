import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import type { Neighbour } from '../memory';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'neighbour',
  palette: 'ornament',
  shape: 'holder',
  slots: {
    steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-1, 1, 2] },
    value: noteValueSlot('1/16'),
  },
  mouths: ['do'],
  // Each note inside visits the pitch `steps` scale steps away and comes back: note, neighbour, note (v3 neighbor2).
  *run(ctx, { steps, value }) {
    const neighbour: Neighbour = { move: 'scalar', steps, value: noteValueOrFail(ctx, value) };
    return yield* runMouthWith(ctx, 'neighbour', neighbour);
  },
});
