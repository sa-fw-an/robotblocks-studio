import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'sharp',
  palette: 'pitch',
  shape: 'holder',
  // Plays fa sharp, a half step above fa.
  example: {
    name: 'music.sharp',
    inside: {
      do: [
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'fa', octave: 4 } } }] },
        },
      ],
    },
  },
  mouths: ['do'],
  // Raises each pitch's own letter a semitone: sharp mi is mi♯, not fa.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'accidental', semitones: 1 });
  },
});
