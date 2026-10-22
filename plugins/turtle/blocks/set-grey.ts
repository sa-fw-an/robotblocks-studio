import { defineBlock } from '@rbs/plugin-api';
import { percentSlot } from '../slots';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-grey',
  palette: 'pen',
  shape: 'command',
  slots: { grey: percentSlot(100) },
  run(ctx, { grey }) {
    findTurtle(ctx).grey = grey;
  },
});
