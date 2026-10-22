import { defineBlock } from '@rbs/plugin-api';
import { pitchOfNumber } from '../pitch-for-blocks';

export default defineBlock({
  name: 'number-to-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  slots: { number: { type: 'number', default: 7, rules: { whole: true } } },
  // The same pitch `pitch-number` plays for this number: 7 is sol 4.
  run: (ctx, { number }) => pitchOfNumber(ctx, number),
});
