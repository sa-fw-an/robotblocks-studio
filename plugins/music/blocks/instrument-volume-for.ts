import { defineBlock } from '@rbs/plugin-api';
import { INSTRUMENT_SLOT, VOLUME_SLOT } from '../block-slots';
import { runMouthKeepingVolumes } from '../run-mouth-with';

export default defineBlock({
  name: 'instrument-volume-for',
  palette: 'volume',
  shape: 'holder',
  // Plays a quiet piano note.
  example: {
    name: 'music.instrument-volume-for',
    slots: { instrument: 'sound.piano', volume: 20 },
    inside: {
      do: [
        {
          name: 'music.set-instrument',
          slots: { instrument: 'sound.piano' },
          inside: {
            do: [{ name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } }],
          },
        },
      ],
    },
  },
  slots: { instrument: INSTRUMENT_SLOT, volume: VOLUME_SLOT },
  mouths: ['do'],
  // Like `set-instrument-volume`, but only for the notes inside; afterwards every volume goes back.
  *run(ctx, { instrument, volume }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    return yield* runMouthKeepingVolumes(ctx, (thread) => {
      thread.instrumentVolumes[instrument] = volume;
    });
  },
});
