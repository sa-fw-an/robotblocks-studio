import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'semitone-interval',
  palette: 'intervals',
  shape: 'holder',
  slots: {
    semitones: {
      type: 'number',
      default: 5,
      rules: { whole: true },
      quickPicks: [-12, 3, 4, 5, 7, 12],
    },
  },
  mouths: ['do'],
  // Each pitch inside also plays this many semitones away: 7 up is a fifth, whatever the key. 0 adds nothing, as in v3.
  *run(ctx, { semitones }) {
    if (semitones === 0) return yield* ctx.runMouth('do');
    const semitoneIntervals = [...ctx.memory(musicMemory).semitoneIntervals, semitones];
    return yield* runMouthWith(ctx, 'semitoneIntervals', semitoneIntervals);
  },
});
