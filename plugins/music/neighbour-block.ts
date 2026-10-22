import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from './block-slots';
import type { Neighbour } from './memory';
import { noteValueOrFail } from './note-value';
import { runMouthWith } from './run-mouth-with';

/** A neighbour Holder: each note inside visits the pitch `steps` away and comes back, as v3's neighbor blocks do. */
export function neighbourBlock(name: string, move: Neighbour['move']) {
  return defineBlock({
    name,
    palette: 'ornament',
    shape: 'holder',
    slots: {
      steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-1, 1, 2] },
      value: noteValueSlot('1/16'),
    },
    mouths: ['do'],
    *run(ctx, { steps, value }) {
      const neighbour: Neighbour = { move, steps, value: noteValueOrFail(ctx, value) };
      return yield* runMouthWith(ctx, 'neighbour', neighbour);
    },
  });
}
