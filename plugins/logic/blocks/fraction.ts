import { defineBlock } from '@rbs/plugin-api';

// A plain value block for an exact fraction, like 1/4, so a fraction needs no divide block (04 §4.4, §6.2).
export default defineBlock({
  name: 'fraction',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  plain: true,
  slots: { value: { type: 'fraction', default: '1/4' } },
  run: (_ctx, { value }) => value,
});
