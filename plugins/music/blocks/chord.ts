import { defineBlock } from '@rbs/plugin-api';
import { CHORD_SLOT, chordNotes } from '../chords';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'chord',
  palette: 'intervals',
  shape: 'holder',
  slots: { chord: CHORD_SLOT },
  mouths: ['do'],
  // Each pitch inside plays as the root of this chord: do in `major` plays do, mi and sol (v3 chordinterval).
  *run(ctx, { chord }) {
    const added = chordNotes(ctx, chord).filter((note) => note.steps !== 0 || note.semitones !== 0);
    const chordIntervals = [...ctx.memory(musicMemory).chordIntervals, ...added];
    return yield* runMouthWith(ctx, 'chordIntervals', chordIntervals);
  },
});
