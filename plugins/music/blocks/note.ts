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
  // Four short notes, one after another.
  example: {
    name: 'logic.repeat',
    slots: { times: 4 },
    inside: {
      do: [
        {
          name: 'music.note',
          slots: { value: '1/8' },
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } }] },
        },
      ],
    },
  },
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
