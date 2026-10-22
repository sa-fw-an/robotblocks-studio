import { defineBlock } from '@rbs/plugin-api';
import { pitchOfNumber } from '../pitch-for-blocks';

export default defineBlock({
  name: 'number-to-octave',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  slots: { number: { type: 'number', default: 7, rules: { whole: true } } },
  // The octave of the pitch `number-to-pitch` gives for the same number: 7 is sol 4, so 4.
  run: (ctx, { number }) => pitchOfNumber(ctx, number).octave,
});
