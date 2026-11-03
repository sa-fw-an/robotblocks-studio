import { defineBlock } from '@rbs/plugin-api';
import type { MusicService } from '../../music/services';
import { findInstrument } from '../kit';

export default defineBlock({
  name: 'set-drum',
  palette: 'drum',
  shape: 'holder',
  // The note plays the snare drum instead of its pitch.
  example: {
    name: 'drums.set-drum',
    slots: { drum: 'snare' },
    inside: {
      do: [
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { drum: { type: 'drums.drum', default: 'kick', pickerOptions: { list: 'drums' } } },
  mouths: ['do'],
  *run(ctx, { drum }) {
    const music = ctx.service<MusicService>('music');
    const replacedDrum = music.setDrumForPitches(ctx, findInstrument(ctx, drum));
    const signal = yield* ctx.runMouth('do');
    // Put back what was there, so a set-drum inside another set-drum ends cleanly (11 §5.6).
    music.setDrumForPitches(ctx, replacedDrum);
    return signal;
  },
});
