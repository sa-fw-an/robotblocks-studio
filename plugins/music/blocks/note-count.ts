import { defineBlock } from '@rbs/plugin-api';
import { ACTION_SLOT } from '../block-slots';
import { countNotesIn } from '../count-notes';

export default defineBlock({
  name: 'note-count',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  slots: { action: ACTION_SLOT },
  // Rests count too, and notes a tie joins count as the one note they sound as.
  *run(ctx, { action }) {
    const tally = yield* countNotesIn(ctx, action);
    return tally.notes;
  },
});
