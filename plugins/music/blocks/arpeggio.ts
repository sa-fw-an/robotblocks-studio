import { defineBlock } from '@rbs/plugin-api';
import { CHORD_SLOT, chordSemitones } from '../chords';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'arpeggio',
  palette: 'intervals',
  shape: 'holder',
  slots: { chord: CHORD_SLOT },
  mouths: ['do'],
  // Runs its mouth once for each note of the chord, moved up to it: do, then mi, then sol in `major`.
  *run(ctx, { chord }) {
    const transposition = ctx.memory(musicMemory).transposition;
    for (const semitones of [0, ...chordSemitones(ctx, chord)]) {
      const signal = yield* runMouthWith(ctx, 'transposition', transposition + semitones);
      if (signal !== undefined) return signal;
    }
    return undefined;
  },
});
