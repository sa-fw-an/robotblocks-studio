import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'keep-between',
  palette: 'number',
  shape: 'value',
  // Prints 10, because 15 is above the highest number.
  example: {
    name: 'logic.print',
    plugged: { value: { name: 'logic.keep-between', slots: { value: 15, low: 0, high: 10 } } },
  },
  gives: 'number',
  slots: {
    value: { type: 'number', default: 15 },
    low: { type: 'number', default: 0 },
    high: { type: 'number', default: 10 },
  },
  run(ctx, { value, low, high }) {
    if (low > high) return ctx.fail('lowAboveHigh', { low, high });
    return Math.min(Math.max(value, low), high);
  },
});
