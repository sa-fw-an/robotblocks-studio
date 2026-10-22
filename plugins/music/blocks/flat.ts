import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'flat',
  palette: 'pitch',
  shape: 'holder',
  mouths: ['do'],
  // A semitone down, spelled to suit the key as v3 does: flat fa is mi.
  *run(ctx) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'semitones', semitones: -1 });
  },
});
