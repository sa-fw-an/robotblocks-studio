import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'staccato',
  palette: 'ornament',
  shape: 'holder',
  slots: { length: noteValueSlot('1/32') },
  mouths: ['do'],
  // Each note inside sounds only this long, then is quiet until its time is up, as in v3.
  *run(ctx, { length }) {
    return yield* runMouthWith(ctx, 'staccato', noteValueOrFail(ctx, length));
  },
});
