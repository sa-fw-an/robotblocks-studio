import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'sharp',
  palette: 'pitch',
  shape: 'holder',
  mouths: ['do'],
  // A semitone up, spelled to suit the key as v3 does: sharp mi is fa.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'semitones', semitones: 1 });
  },
});
