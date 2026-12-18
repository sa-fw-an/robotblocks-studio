import { defineBlock } from '@rbs/plugin-api';

const DEGREES_IN_HALF_TURN = 180;

export default defineBlock({
  name: 'to-radians',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 180 } },
  run: (_ctx, { value }) => (value * Math.PI) / DEGREES_IN_HALF_TURN,
});
