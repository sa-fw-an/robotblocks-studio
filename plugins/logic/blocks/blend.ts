import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'blend',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  slots: {
    from: { type: 'number', default: 0 },
    to: { type: 'number', default: 100 },
    amount: {
      type: 'number',
      default: 0.5,
      rules: { min: 0, max: 1 },
      quickPicks: [0, 0.25, 0.5, 0.75, 1],
    },
  },
  run: (_ctx, { from, to, amount }) => from + (to - from) * amount,
});
