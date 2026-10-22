import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'control-point-2',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 100 }, y: { type: 'number', default: 25 } },
  run(ctx, { x, y }) {
    findTurtle(ctx).controlPoint2 = { x, y };
  },
});
