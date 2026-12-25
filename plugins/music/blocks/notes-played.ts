import { defineBlock, divideFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { lengthOrFail, readNoteValue } from '../note-value';

export default defineBlock({
  name: 'notes-played',
  palette: 'meter',
  shape: 'value',
  gives: 'number',
  // No rule against 0 here: it gives 0.
  slots: { value: { type: 'music.note-value', default: '1/4' } },
  // How many notes of this value fit in what this thread has played so far, kept exact; 0 for a value of 0.
  run(ctx, { value }) {
    const noteValue = readNoteValue(value);
    if (noteValue === undefined) return ctx.fail('notNoteValue', { value });
    if (noteValue.top === 0) return 0;
    return divideFractions(ctx.memory(musicMemory).wholeNotesPlayed, lengthOrFail(ctx, noteValue));
  },
});
