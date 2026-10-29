import { defineBlock } from '@rbs/plugin-api';

// A plain value block for an exact fraction, like 1/4. v3 used a divide block for this (04 §4.4, §6.2).
export default defineBlock({
  name: 'fraction',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  plain: true,
  slots: { value: { type: 'fraction', default: '1/4' } },
  run: (_ctx, { value }) => value,
});
