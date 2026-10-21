import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'sqrt',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 64 } },
  run(ctx, { value }) {
    if (value < 0) return ctx.fail('negativeSquareRoot', { value });
    return Math.sqrt(value);
  },
});
