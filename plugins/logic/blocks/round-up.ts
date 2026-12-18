import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'round-up',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 2.5 } },
  run: (_ctx, { value }) => Math.ceil(value),
});
