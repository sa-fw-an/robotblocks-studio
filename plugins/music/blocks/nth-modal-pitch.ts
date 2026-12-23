import { defineBlock } from '@rbs/plugin-api';
import { PITCH_MEASURERS } from '../block-slots';
import { addPitchFromBlock, tuningForBlock } from '../pitch-for-blocks';
import { pitchAtPlace } from '../scale-places';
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
  belongsInside: ['music.note', ...PITCH_MEASURERS],
  // Counts notes of the mode from 0, the tonic; past the end of the mode it goes on into the next octave.
  // Named in solfège, so every user's trace is the same.
  *run(ctx, { number, octave }) {
    const tuning = tuningForBlock(ctx);
    const startOfOctave = octave * tuning.scale.offsets.length;
    const place = semitoneOfDegree(startOfOctave + number, tuning.scale);
    yield* addPitchFromBlock(ctx, pitchAtPlace(place, 'solfege', tuning));
  },
});
