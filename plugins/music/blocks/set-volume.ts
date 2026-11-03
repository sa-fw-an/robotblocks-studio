import { defineBlock } from '@rbs/plugin-api';
import { VOLUME_SLOT } from '../block-slots';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'set-volume',
  palette: 'volume',
  shape: 'holder',
  // Plays a quiet note.
  example: {
    name: 'music.set-volume',
    slots: { volume: 20 },
    inside: {
      do: [
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { volume: VOLUME_SLOT },
  mouths: ['do'],
  *run(ctx, { volume }) {
    return yield* runMouthWith(ctx, 'volume', volume);
  },
});
