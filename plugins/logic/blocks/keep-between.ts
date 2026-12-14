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
  // Low and high may be the other way round, as in random, so old projects keep running.
  run(_ctx, { value, low, high }) {
    const lowest = Math.min(low, high);
    const highest = Math.max(low, high);
    return Math.min(Math.max(value, lowest), highest);
  },
});
