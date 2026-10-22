import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'control-point-1',
  palette: 'graphics',
  shape: 'command',
  slots: { x: { type: 'number', default: 100 }, y: { type: 'number', default: 75 } },
  run(ctx, { x, y }) {
    findTurtle(ctx).controlPoint1 = { x, y };
  },
});
