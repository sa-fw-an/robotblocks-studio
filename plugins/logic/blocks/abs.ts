import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'abs',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: -5 } },
  run: (_ctx, { value }) => Math.abs(value),
});
