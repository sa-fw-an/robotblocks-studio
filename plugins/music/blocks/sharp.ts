import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'sharp',
  palette: 'pitch',
  shape: 'holder',
  mouths: ['do'],
  // Raises each pitch's own letter a semitone: sharp mi is mi♯. v3 moved it and spelled it by the key, as fa.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'accidental', semitones: 1 });
  },
});
