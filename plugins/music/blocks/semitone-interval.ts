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
      default: 7,
      rules: { whole: true },
      quickPicks: [-12, 3, 4, 5, 7, 12],
    },
  },
  mouths: ['do'],
  // Each pitch inside also plays this many semitones away: 7 up is a fifth, whatever the key.
  *run(ctx, { semitones }) {
    const semitoneIntervals = [...ctx.memory(musicMemory).semitoneIntervals, semitones];
    return yield* runMouthWith(ctx, 'semitoneIntervals', semitoneIntervals);
  },
});
