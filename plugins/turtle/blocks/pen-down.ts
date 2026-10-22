import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-down',
  palette: 'pen',
  shape: 'command',
  run(ctx) {
    findTurtle(ctx).isPenDown = true;
  },
});
