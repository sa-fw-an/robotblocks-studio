import { defineBlock, fractionFromNumber } from '@rbs/plugin-api';

export default defineBlock({
  name: 'as-fraction',
  palette: 'extras',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 0.5 } },
  run: (_ctx, { value }) => fractionFromNumber(value),
});
