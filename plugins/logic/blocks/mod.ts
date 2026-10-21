import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'mod',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { left: { type: 'number', default: 10 }, right: { type: 'number', default: 3 } },
  run(ctx, { left, right }) {
    if (right === 0) return ctx.fail('divideByZero');
    return left % right;
  },
});
