import { defineBlock } from '@rbs/plugin-api';
import { runMouthWithPitchChange } from '../run-mouth-with';

export default defineBlock({
  name: 'transpose',
  palette: 'pitch',
  shape: 'holder',
  slots: {
    semitones: {
      type: 'number',
      default: 1,
      quickPicks: [-12, -1, 1, 2, 12],
    },
  },
  mouths: ['do'],
  // Moves each pitch inside by semitones, spelled to suit the key: 2 makes sol into la.
  // Part of a semitone, like 0.5 for a quarter tone, multiplies the hertz, and an invert around it mirrors it.
  *run(ctx, { semitones }) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'semitones', semitones });
  },
});
