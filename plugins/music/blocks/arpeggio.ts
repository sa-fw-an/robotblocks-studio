import { defineBlock } from '@rbs/plugin-api';
import { CHORD_SLOT, chordNotes } from '../chords';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'arpeggio',
  palette: 'intervals',
  shape: 'holder',
  slots: { chord: CHORD_SLOT },
  mouths: ['do'],
  // Each note inside plays once per chord note, in a row: do, sol in `major` plays do mi sol, sol ti re (v3).
  *run(ctx, { chord }) {
    return yield* runMouthWith(ctx, 'arpeggio', [...chordNotes(ctx, chord)]);
  },
});
