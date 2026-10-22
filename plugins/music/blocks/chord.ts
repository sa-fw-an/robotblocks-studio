import { defineBlock } from '@rbs/plugin-api';
import { CHORD_SLOT, chordSemitones } from '../chords';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'chord',
  palette: 'intervals',
  shape: 'holder',
  slots: { chord: CHORD_SLOT },
  mouths: ['do'],
  // Each pitch inside plays as the root of this chord: do in `major` plays do, mi and sol.
  *run(ctx, { chord }) {
    const semitoneIntervals = [
      ...ctx.memory(musicMemory).semitoneIntervals,
      ...chordSemitones(ctx, chord),
    ];
    return yield* runMouthWith(ctx, 'semitoneIntervals', semitoneIntervals);
  },
});
