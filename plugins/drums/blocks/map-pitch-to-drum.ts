import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { DRUM_SLOT, findInstrument } from '../kit';

export default defineBlock({
  name: 'map-pitch-to-drum',
  palette: 'drum',
  shape: 'holder',
  // From here on, every sol 4 plays the kick drum instead, so the note plays a kick.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        {
          name: 'drums.map-pitch-to-drum',
          slots: { drum: 'kick' },
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { drum: DRUM_SLOT },
  mouths: ['do'],
  // Unlike set-drum, the mapping lasts after the mouth ends, for the rest of the thread.
  *run(ctx, { drum }) {
    const music = ctx.service<MusicService>('music');
    return yield* music.mapPitchesToDrum(ctx, findInstrument(ctx, drum));
  },
});
