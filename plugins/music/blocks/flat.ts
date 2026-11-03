import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'flat',
  palette: 'pitch',
  shape: 'holder',
  // Plays ti flat, a half step below ti.
  example: {
    name: 'music.flat',
    inside: {
      do: [
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'ti', octave: 4 } } }] },
        },
      ],
    },
  },
  mouths: ['do'],
  // Lowers each pitch's own letter a semitone: flat fa is fa♭, not mi.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'accidental', semitones: -1 });
  },
});
