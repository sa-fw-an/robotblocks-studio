import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-font',
  palette: 'pen',
  shape: 'command',
  slots: {
    font: {
      type: 'text',
      default: 'sans-serif',
      rules: { notEmpty: true },
      quickPicks: ['sans-serif', 'serif', 'monospace', 'cursive'],
    },
  },
  run(ctx, { font }) {
    findTurtle(ctx).font = font;
  },
});
