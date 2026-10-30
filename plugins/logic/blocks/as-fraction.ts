import { defineBlock, fractionFromNumber, fractionToText } from '@rbs/plugin-api';

export default defineBlock({
  name: 'as-fraction',
  palette: 'extras',
  shape: 'value',
  gives: 'text',
  slots: { value: { type: 'number', default: 0.5 } },
  // Text, like v3's float to fraction, so print shows 1/2; a number slot still reads it exactly.
  run: (_ctx, { value }) => fractionToText(fractionFromNumber(value)),
});
