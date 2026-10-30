import { defineBlock, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { lengthBeforeSwing } from '../note-length';
import { noteValueOrFail } from '../note-value';
import { playerForBlock } from '../player';
import { playRhythmNotes } from '../rhythm-notes';

// One simple tuplet plays at most 128 notes.
const MOST_NOTES = 128;

export default defineBlock({
  name: 'simple-tuplet',
  palette: 'rhythm',
  shape: 'command',
  slots: {
    count: {
      type: 'number',
      default: 3,
      rules: { min: 1, max: MOST_NOTES, whole: true },
      quickPicks: [3, 5, 7],
      whenBroken: 'fix',
    },
    value: noteValueSlot('1/2'),
  },
  // This many notes fill one value, made longer by dots around it. Each note is sol 4.
  *run(ctx, { count, value }) {
    const thread = ctx.memory(musicMemory);
    const oneNote = multiplyFractions(noteValueOrFail(ctx, value), makeFraction(1, count));
    yield* playRhythmNotes(playerForBlock(ctx), count, lengthBeforeSwing(thread, oneNote));
  },
});
