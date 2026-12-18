import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'round',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 2.5 } },
  // Rounds a half away from zero on both sides, so -2.5 becomes -3 just as 2.5 becomes 3.
  run: (_ctx, { value }) => Math.sign(value) * Math.round(Math.abs(value)),
});
