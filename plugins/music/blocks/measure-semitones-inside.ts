import { defineBlock } from '@rbs/plugin-api';
import { semitoneOf } from '../pitch-hertz';
import { firstTwoPitchesInside } from '../pitches-inside';

export default defineBlock({
  name: 'measure-semitones-inside',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  mouths: ['do'],
  // Semitones from the first pitch inside up to the second, less than 0 going down.
  run(ctx) {
    const { from, to, tuning } = firstTwoPitchesInside(ctx);
    const semitones = (semitoneOf(to.pitch, tuning) ?? 0) - (semitoneOf(from.pitch, tuning) ?? 0);
    return semitones + to.partSemitones - from.partSemitones;
  },
});
