import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWithPitchChange } from '../run-mouth-with';
import { OCTAVE_RATIO, SEMITONES_PER_OCTAVE } from '../scales';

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
  // Part of a semitone, like 0.5 for a quarter tone, multiplies the hertz, as ratio-transpose does.
  *run(ctx, { semitones }) {
    const wholeSemitones = Math.trunc(semitones);
    const thread = ctx.memory(musicMemory);
    const ratioBefore = thread.ratio;
    thread.ratio *= OCTAVE_RATIO ** ((semitones - wholeSemitones) / SEMITONES_PER_OCTAVE);
    const signal = yield* runMouthWithPitchChange(ctx, {
      kind: 'semitones',
      semitones: wholeSemitones,
    });
    thread.ratio = ratioBefore;
    return signal;
  },
});
