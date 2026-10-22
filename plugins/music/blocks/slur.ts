import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'slur',
  palette: 'ornament',
  shape: 'holder',
  slots: { length: noteValueSlot('1/16') },
  mouths: ['do'],
  // Each note inside sounds this much longer, so it runs into the next one, as in v3.
  *run(ctx, { length }) {
    return yield* runMouthWith(ctx, 'slur', noteValueOrFail(ctx, length));
  },
});
