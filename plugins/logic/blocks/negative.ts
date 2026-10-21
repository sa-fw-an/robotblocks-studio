import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'negative',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 5 } },
  run: (_ctx, { value }) => -value,
});
