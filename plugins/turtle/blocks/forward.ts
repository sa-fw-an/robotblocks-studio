import { defineBlock } from '@rbs/plugin-api';
import { moveForward } from '../moving';
import { STEPS_SLOT } from '../slots';

export default defineBlock({
  name: 'forward',
  palette: 'graphics',
  shape: 'command',
  slots: { steps: STEPS_SLOT },
  run(ctx, { steps }) {
    moveForward(ctx, steps);
  },
});
