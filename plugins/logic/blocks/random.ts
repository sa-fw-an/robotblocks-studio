import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'random',
  palette: 'number',
  shape: 'value',
  // Prints a dice throw, from 1 to 6.
  example: { name: 'logic.print', plugged: { value: { name: 'logic.random', slots: { to: 6 } } } },
  gives: 'number',
  slots: {
    from: { type: 'number', default: 1 },
    to: { type: 'number', default: 10 },
  },
  // Picks from the whole numbers between the two, so decimals never give a number outside them.
  run(ctx, { from, to }) {
    const lowest = Math.ceil(Math.min(from, to));
    const highest = Math.floor(Math.max(from, to));
    if (lowest > highest) return Math.min(from, to);
    const choiceCount = highest - lowest + 1;
    return lowest + Math.floor(ctx.random() * choiceCount);
  },
});
