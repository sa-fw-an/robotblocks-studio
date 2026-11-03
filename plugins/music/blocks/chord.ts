import { defineBlock } from '@rbs/plugin-api';
import { CHORD_SLOT, chordNotes } from '../chords';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'chord',
  palette: 'intervals',
  shape: 'holder',
  // Plays do, mi and sol together: a major chord on do.
  example: {
    name: 'music.chord',
    inside: {
      do: [
        {
          name: 'music.note',
          slots: { value: '1/2' },
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { chord: CHORD_SLOT },
  mouths: ['do'],
  // Each pitch inside plays as the root of this chord: do in `major` plays do, mi and sol.
  *run(ctx, { chord }) {
    const added = chordNotes(ctx, chord).filter((note) => note.steps !== 0 || note.semitones !== 0);
    const chordIntervals = [...ctx.memory(musicMemory).chordIntervals, ...added];
    return yield* runMouthWith(ctx, 'chordIntervals', chordIntervals);
  },
});
