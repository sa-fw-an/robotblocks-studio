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
      rules: { whole: true },
      quickPicks: [-12, -1, 1, 2, 12],
    },
  },
  mouths: ['do'],
  // Moves each pitch inside by semitones, spelled to suit the key: 2 makes sol into la.
  *run(ctx, { semitones }) {
    return yield* runMouthWithPitchChange(ctx, { kind: 'semitones', semitones });
  },
});
