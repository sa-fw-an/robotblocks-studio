import { defineBlock } from '@rbs/plugin-api';
import { sendMoved } from '../moved-message';
import { moveForward } from '../moving';
import { STEPS_SLOT } from '../slots';

export default defineBlock({
  name: 'back',
  palette: 'graphics',
  shape: 'command',
  slots: { steps: STEPS_SLOT },
  run(ctx, { steps }) {
    moveForward(ctx, -steps);
    sendMoved(ctx, { kind: 'back', amount: steps });
  },
});
