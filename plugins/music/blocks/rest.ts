import { defineBlock } from '@rbs/plugin-api';
import { CHORD_REST } from '../chords';
import musicMemory from '../memory';

export default defineBlock({
  name: 'rest',
  palette: 'rhythm',
  shape: 'command',
  // A 1/4 note of silence, then sol: the tune waits one beat before it plays.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'music.note', inside: { do: [{ name: 'music.rest' }] } },
        { name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } },
      ],
    },
  },
  belongsInside: ['music.note', 'music.define-chord'],
  // It adds nothing, so a note with only a rest is silent for its length. Outside a note it does nothing and takes no time.
  // Inside `define-chord` it is a turn an arpeggio of that chord leaves silent.
  run(ctx) {
    ctx.memory(musicMemory).definingChord?.push(CHORD_REST);
  },
});
