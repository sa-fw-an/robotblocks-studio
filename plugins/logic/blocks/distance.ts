import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'distance',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: {
    x1: { type: 'number', default: 0 },
    y1: { type: 'number', default: 0 },
    x2: { type: 'number', default: 100 },
    y2: { type: 'number', default: 100 },
  },
  run: (_ctx, { x1, y1, x2, y2 }) => Math.hypot(x2 - x1, y2 - y1),
});
