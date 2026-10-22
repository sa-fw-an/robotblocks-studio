import { defineBlock } from '@rbs/plugin-api';
import { percentSlot } from '../slots';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-shade',
  palette: 'pen',
  shape: 'command',
  slots: { shade: percentSlot(50) },
  run(ctx, { shade }) {
    findTurtle(ctx).shade = shade;
  },
});
