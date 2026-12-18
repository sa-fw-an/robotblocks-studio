import { defineBlock } from '@rbs/plugin-api';
import { ACTION_SLOT } from '../block-slots';
import { countNotesIn } from '../count-notes';

export default defineBlock({
  name: 'note-values-sum',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  slots: { action: ACTION_SLOT },
  // Kept exact in whole notes: a 1/4 and a 1/8 note give 3/8.
  *run(ctx, { action }) {
    const tally = yield* countNotesIn(ctx, action);
    return tally.wholeNotes;
  },
});
