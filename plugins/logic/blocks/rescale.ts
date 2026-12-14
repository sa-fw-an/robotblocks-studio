import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'rescale',
  palette: 'number',
  shape: 'value',
  // Prints 50: 5 is halfway from 0 to 10, and 50 is halfway from 0 to 100.
  example: {
    name: 'logic.print',
    plugged: { value: { name: 'logic.rescale', slots: { value: 5 } } },
  },
  gives: 'number',
  slots: {
    value: { type: 'number', default: 5 },
    'from-low': { type: 'number', default: 0 },
    'from-high': { type: 'number', default: 10 },
    'to-low': { type: 'number', default: 0 },
    'to-high': { type: 'number', default: 100 },
  },
  run(ctx, slots) {
    const fromSize = slots['from-high'] - slots['from-low'];
    if (fromSize === 0) return ctx.fail('emptyRange');
    const share = (slots.value - slots['from-low']) / fromSize;
    return slots['to-low'] + share * (slots['to-high'] - slots['to-low']);
  },
});
