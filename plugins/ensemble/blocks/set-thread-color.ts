import { defineBlock } from '@rbs/plugin-api';
import { turtleServiceOf } from '../members';

export default defineBlock({
  name: 'set-thread-color',
  palette: 'ensemble',
  shape: 'command',
  // Like v3's set turtle colour: the colour of this turtle's shell, not of its pen.
  slots: {
    color: { type: 'number', default: 0, quickPicks: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90] },
  },
  run(ctx, { color }) {
    turtleServiceOf(ctx).setShellHue(ctx, color);
  },
});
