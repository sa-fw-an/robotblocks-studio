import { defineBlock } from '@rbs/plugin-api';
import { addPitchFromBlock, solfegePitch, tuningForBlock } from '../pitch-for-blocks';
import { semitoneOfDegree } from '../scales';

export default defineBlock({
  name: 'nth-modal-pitch',
  palette: 'pitch',
  shape: 'command',
  slots: {
    number: {
      type: 'number',
      default: 4,
      rules: { whole: true },
      quickPicks: [0, 2, 4, 7],
      whenBroken: 'fix',
    },
    octave: { type: 'number', default: 4, rules: { whole: true }, whenBroken: 'fix' },
  },
  belongsInside: ['music.note'],
  // Counts notes of the mode from 0, the tonic; past the end of the mode it goes on into the next octave.
  *run(ctx, { number, octave }) {
    const tuning = tuningForBlock(ctx);
    const startOfOctave = octave * tuning.scale.offsets.length;
    yield* addPitchFromBlock(
      ctx,
      solfegePitch(semitoneOfDegree(startOfOctave + number, tuning.scale), tuning),
    );
  },
});
