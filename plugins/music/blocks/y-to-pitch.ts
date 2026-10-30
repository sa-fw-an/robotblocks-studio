import { defineBlock } from '@rbs/plugin-api';
import { tuningForBlock } from '../pitch-for-blocks';
import { LETTERS, readPitchName } from '../pitch-names';
import { pitchAtPlace } from '../scale-places';
import { STAFF_STEP_HEIGHT } from '../staff-grid';

const OCTAVE_AT_ZERO = 4;

export default defineBlock({
  name: 'y-to-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  slots: { y: { type: 'number', default: 50 } },
  // Turns a height on the stage into the staff pitch there, spelled as the key's scale spells that letter: F in G major is F♯.
  run(ctx, { y }) {
    const step = Math.floor(y / STAFF_STEP_HEIGHT + 1 / 2);
    const octaves = Math.floor(step / LETTERS.length);
    const letter = LETTERS[step - octaves * LETTERS.length] ?? 'C';
    const tuning = tuningForBlock(ctx);
    const scaleNames = tuning.scale.offsets.map((offset) => {
      return pitchAtPlace(tuning.scale.tonic + offset, 'letters', tuning).name;
    });
    const name =
      scaleNames.find((scaleName) => readPitchName(scaleName)?.base === letter) ?? letter;
    return { name, octave: OCTAVE_AT_ZERO + octaves };
  },
});
