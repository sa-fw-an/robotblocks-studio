import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'atan',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 1 } },
  run: (_ctx, { value }) => Math.atan(value),
});
