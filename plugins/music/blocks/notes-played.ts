import { defineBlock, divideFractions } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';

export default defineBlock({
  name: 'notes-played',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  slots: { value: noteValueSlot('1/4') },
  // How many notes of this value fit in what this thread has played so far, kept exact.
  run(ctx, { value }) {
    const thread = ctx.memory(musicMemory);
    return divideFractions(thread.wholeNotesPlayed, noteValueOrFail(ctx, value));
  },
});
