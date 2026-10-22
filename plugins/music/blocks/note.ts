import { defineBlock } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { playNote, startNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'note',
  palette: 'rhythm',
  shape: 'holder',
  slots: { value: noteValueSlot('1/4') },
  mouths: ['do'],
  // The mouth really runs, so repeat, actions and variables work inside a note (11 §5.5).
  *run(ctx, { value }) {
    const thread = ctx.memory(musicMemory);
    const outer = thread.building;
    const built = startNote(thread, noteValueOrFail(ctx, value));
    thread.building = built;
    const signal = yield* ctx.runMouth('do');
    thread.building = outer;
    yield* playNote(playerForBlock(ctx), built);
    return signal;
  },
});
