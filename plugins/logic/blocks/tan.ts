import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'tan',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 3.14159 } },
  run: (_ctx, { value }) => Math.tan(value),
});
