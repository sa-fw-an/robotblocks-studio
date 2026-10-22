import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'glide',
  palette: 'ornament',
  shape: 'holder',
  slots: { length: noteValueSlot('1/16') },
  mouths: ['do'],
  // Each note inside slides into its pitch from the note before, taking this note value, as in v3.
  *run(ctx, { length }) {
    return yield* runMouthWith(ctx, 'glide', {
      length: noteValueOrFail(ctx, length),
      lastHz: null,
    });
  },
});
