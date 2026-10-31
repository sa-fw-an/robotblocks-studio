import { defineBlock } from '@rbs/plugin-api';
import { poseOf, sendMoved } from '../moved-message';
import { moveForward } from '../moving';
import { STEPS_SLOT } from '../slots';
import { findTurtle } from '../turtles';

export default defineBlock({
  name: 'forward',
  palette: 'graphics',
  shape: 'command',
  slots: { steps: STEPS_SLOT },
  run(ctx, { steps }) {
    const from = poseOf(findTurtle(ctx));
    moveForward(ctx, steps);
    sendMoved(ctx, from, { kind: 'forward', amount: steps });
  },
});
