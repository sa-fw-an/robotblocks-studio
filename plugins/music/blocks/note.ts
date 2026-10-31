import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { collectNote, playNote, startNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'note',
  palette: 'rhythm',
  shape: 'holder',
  slots: { value: noteValueSlot('1/4') },
  mouths: ['do'],
  // The mouth really runs, so repeat, actions and variables work inside a note (11 §5.5).
  *run(ctx, { value }) {
    const built = startNote(ctx.memory(musicMemory), noteValueOrFail(ctx, value), ctx.block);
    const signal = yield* collectNote(ctx, built);
    yield* playNote(playerForBlock(ctx), built);
    return signal;
  },
});
