import { defineBlock } from '@rbs/plugin-api';
import { LETTERS } from '../pitch-names';

// On a staff, each line or space is one letter higher, 12.5 stage units apart, with C4 at y 0, as in v3.
const STAFF_STEP_HEIGHT = 12.5;
const OCTAVE_AT_ZERO = 4;

export default defineBlock({
  name: 'y-to-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  slots: { y: { type: 'number', default: 0 } },
  // Turns a height on the stage into the staff pitch there, like a mouse's y into a note.
  run(_ctx, { y }) {
    const step = Math.floor(y / STAFF_STEP_HEIGHT + 1 / 2);
    const octaves = Math.floor(step / LETTERS.length);
    const letter = LETTERS[step - octaves * LETTERS.length] ?? 'C';
    return { name: letter, octave: OCTAVE_AT_ZERO + octaves };
  },
});
