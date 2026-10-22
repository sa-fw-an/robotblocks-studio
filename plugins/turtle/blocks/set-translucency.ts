import { defineBlock } from '@rbs/plugin-api';
import { percentSlot } from '../slots';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'set-translucency',
  palette: 'pen',
  shape: 'command',
  slots: { translucency: percentSlot(50) },
  run(ctx, { translucency }) {
    findTurtle(ctx).translucency = translucency;
  },
});
