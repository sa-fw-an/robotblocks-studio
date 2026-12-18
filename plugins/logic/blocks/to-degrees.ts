import { defineBlock } from '@rbs/plugin-api';

const DEGREES_IN_HALF_TURN = 180;

export default defineBlock({
  name: 'to-degrees',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 3.14159 } },
  run: (_ctx, { value }) => (value * DEGREES_IN_HALF_TURN) / Math.PI,
});
