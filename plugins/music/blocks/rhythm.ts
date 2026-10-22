import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import { noteValueOrFail } from '../note-value';
import { playerForBlock } from '../player';
import { playRhythmNotes } from '../rhythm-notes';

// v3 plays at most 128 notes from one rhythm block.
const MOST_NOTES = 128;

export default defineBlock({
  name: 'rhythm',
  palette: 'rhythm',
  shape: 'command',
  slots: {
    count: {
      type: 'number',
      default: 3,
      rules: { min: 1, max: MOST_NOTES, whole: true },
      quickPicks: [2, 3, 4, 8],
      whenBroken: 'fix',
    },
    value: noteValueSlot('1/4'),
  },
  // As v3's rhythm: swing changes its notes, but dots and tuplets around it don't.
  *run(ctx, { count, value }) {
    yield* playRhythmNotes(playerForBlock(ctx), count, noteValueOrFail(ctx, value));
  },
});
