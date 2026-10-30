import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'flat',
  palette: 'pitch',
  shape: 'holder',
  mouths: ['do'],
  // Lowers each pitch's own letter a semitone: flat fa is fa♭. v3 moved it and spelled it by the key, as mi.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'accidental', semitones: -1 });
  },
});
