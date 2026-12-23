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
    return (semitoneOf(to, tuning) ?? 0) - (semitoneOf(from, tuning) ?? 0);
  },
});
