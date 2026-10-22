import { defineBlock } from '@rbs/plugin-api';
import { moveForward } from '../moving';

export default defineBlock({
  name: 'forward',
  palette: 'graphics',
  shape: 'command',
  slots: { steps: { type: 'number', default: 100, quickPicks: [10, 50, 100, 200] } },
  run(ctx, { steps }) {
    moveForward(ctx, steps);
  },
});
