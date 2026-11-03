import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'random',
  palette: 'number',
  shape: 'value',
  // Prints a dice throw, from 1 to 6.
  example: { name: 'logic.print', plugged: { value: { name: 'logic.random', slots: { to: 6 } } } },
  gives: 'number',
  slots: {
    from: { type: 'number', default: 1, rules: { whole: true } },
    to: { type: 'number', default: 10, rules: { whole: true } },
  },
  run(ctx, { from, to }) {
    const lowest = Math.min(from, to);
    const choiceCount = Math.abs(to - from) + 1;
    return lowest + Math.floor(ctx.random() * choiceCount);
  },
});
