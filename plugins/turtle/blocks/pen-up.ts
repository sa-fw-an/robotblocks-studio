import { defineBlock } from '@rbs/plugin-api';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'pen-up',
  palette: 'pen',
  shape: 'command',
  run(ctx) {
    findTurtle(ctx).isPenDown = false;
  },
});
