import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'power',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: { left: { type: 'number', default: 2 }, right: { type: 'number', default: 3 } },
  run(ctx, { left, right }) {
    const answer = left ** right;
    if (!Number.isFinite(answer)) return ctx.fail('noAnswer');
    return answer;
  },
});
