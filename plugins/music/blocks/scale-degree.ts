import { defineBlock } from '@rbs/plugin-api';
import { addPitchFromBlock, solfegePitch, tuningForBlock } from '../pitch-for-blocks';
import { semitoneOfDegree } from '../scales';

export default defineBlock({
  name: 'scale-degree',
  palette: 'pitch',
  shape: 'command',
  slots: {
    degree: {
      type: 'number',
      default: 5,
      rules: { min: 1, whole: true },
      quickPicks: [1, 3, 5],
      whenBroken: 'fix',
    },
    octave: { type: 'number', default: 4, rules: { whole: true }, whenBroken: 'fix' },
  },
  belongsInside: ['music.note'],
  // Degree 1 is the key's tonic in that octave, so degree 5 in C major, octave 4, is sol 4.
  *run(ctx, { degree, octave }) {
    const tuning = tuningForBlock(ctx);
    const notesInScale = tuning.scale.offsets.length;
    const semitone = semitoneOfDegree(octave * notesInScale + degree - 1, tuning.scale);
    yield* addPitchFromBlock(ctx, solfegePitch(semitone, tuning));
  },
});
